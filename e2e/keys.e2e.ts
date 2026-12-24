import { company } from './support/content';
import {
  chunkKinds,
  chunks,
  expect,
  key,
  keyboard,
  keyboardVisible,
  KEYS,
  langKey,
  markChunks,
  marks,
  open,
  tape,
  tearKey,
  test,
  type ChunkKind,
  type KeyName,
} from './support/fixtures';
import { expectFed, settled } from './support/paper';

/** Какой кусок печатает клавиша (§5). */
const PRINTS: Record<KeyName, ChunkKind> = {
  experience: 'experience',
  skills: 'skills',
  about: 'about',
  pdf: 'pdf',
  json: 'json',
  contact: 'contact',
};

test.describe('§12 п.1: кликабельно только клавиши, ссылки наружу и RU/EN', () => {
  test('на экране нет других кликабельных элементов и ссылок на страницы сайта', async ({
    page,
  }) => {
    await open(page);
    // напечатать все куски со ссылками: «Написать» (Telegram, почта), «PDF», «JSON»
    for (const name of ['contact', 'pdf', 'json'] as const) {
      await key(page, name).click();
      await expect(chunks(page).last()).toHaveAttribute('data-chunk', PRINTS[name]);
    }

    const found = await page.evaluate(() => {
      const selector =
        'a[href], button, input, select, textarea, summary, [role="button"], [role="link"], [onclick], [tabindex]:not([tabindex="-1"])';
      const keys = document.querySelector('[role="group"][aria-label="Клавиши"]');
      return [...document.querySelectorAll<HTMLElement>(selector)]
        .filter((el) => {
          // элемент за пределами документа (ссылка «к чеку» видна только с клавиатуры) не на экране
          const box = el.getBoundingClientRect();
          return box.width > 0 && box.height > 0 && box.bottom + window.scrollY > 0;
        })
        .map((el) => {
          const style = getComputedStyle(el);
          return {
            tag: el.tagName.toLowerCase(),
            text: (el.getAttribute('aria-label') ?? el.textContent ?? '').trim(),
            inKeys: keys?.contains(el) ?? false,
            href: el instanceof HTMLAnchorElement ? el.href : null,
            target: el.getAttribute('target'),
            rel: el.getAttribute('rel') ?? '',
            underline: style.textDecorationLine.includes('underline'),
          };
        });
    });

    const origin = new URL(page.url()).origin;
    for (const el of found) {
      const label = `${el.tag} «${el.text}»`;
      if (el.tag === 'button') {
        const allowed =
          el.inKeys ||
          /^(Оторвать чек)/.test(el.text) ||
          /^(Switch to English|Переключить на русский)$/.test(el.text);
        expect(allowed, `${label}: кнопка не клавиша и не RU/EN`).toBe(true);
        continue;
      }
      expect(el.tag, `${label}: кликабельный элемент не кнопка и не ссылка`).toBe('a');
      const href = new URL(el.href ?? '');
      expect(el.underline, `${label}: ссылка не подчёркнута`).toBe(true);
      if (href.protocol === 'mailto:') continue;
      // ссылки на файлы API (resume.pdf, resume.json, files) не страницы сайта
      const sitePage = href.origin === origin && !href.pathname.startsWith('/api/');
      expect(sitePage, `${label}: ссылка на страницу сайта ${el.href}`).toBe(false);
      expect(el.target, `${label}: не в новой вкладке`).toBe('_blank');
      expect(el.rel, `${label}: без noopener`).toContain('noopener');
    }
  });
});

// п.3 §12 tz-fix-keys (лента идёт к началу куска) заменён tz-print §3: кусок выходит из щели
test.describe('§12 п.2 и tz-print §3 п.3: нажатие каждой клавиши', () => {
  for (const name of Object.keys(KEYS) as KeyName[]) {
    test(`«${name}»: адрес тот же, без вкладок и скачиваний, кусок за 1,5 с и виден`, async ({
      page,
      watch,
    }) => {
      // PDF здесь из кэша; сборка заново — в queue.e2e.ts
      await open(page);
      const url = page.url();
      await key(page, name).click();
      await expect(chunks(page).last()).toHaveAttribute('data-chunk', PRINTS[name], {
        timeout: 1500,
      });
      expect(page.url()).toBe(url);
      await page.waitForTimeout(300);
      expect(watch.popups, 'открылась новая вкладка').toHaveLength(0);
      expect(watch.downloads, 'началось скачивание').toBe(0);

      // tz-print §3 п.3: кусок вышел из щели целиком, клавиатура в видимой части окна
      await settled(page);
      await expectFed(page, chunks(page).last());
      await expect.poll(() => keyboardVisible(page), { message: 'клавиатура не видна' }).toBe(true);
    });
  }

  test('на длинной ленте: после многих нажатий новый кусок у щели, клавиатура видна', async ({
    page,
  }) => {
    await open(page);
    const order: KeyName[] = ['experience', 'about', 'skills', 'contact', 'experience', 'json'];
    for (const name of order) {
      await key(page, name).click();
      const chunk = chunks(page).last();
      await expect(chunk).toHaveAttribute('data-chunk', PRINTS[name], { timeout: 1500 });
      await settled(page);
      await expectFed(page, chunk);
      await expect.poll(() => keyboardVisible(page), { message: 'клавиатура не видна' }).toBe(true);
    }
  });
});

test.describe('§12 п.4–5: порядок и повторы', () => {
  test('куски в порядке нажатий, напечатанное раньше остаётся теми же узлами', async ({ page }) => {
    await open(page);
    const order: KeyName[] = ['about', 'json', 'skills', 'contact', 'pdf'];
    const expected: string[] = ['receipt'];
    for (const name of order) {
      const before = await markChunks(page);
      await key(page, name).click();
      expected.push(PRINTS[name]);
      await expect.poll(() => chunkKinds(page)).toEqual(expected);
      const after = await marks(page);
      expect(after.slice(0, before), 'кусок перепечатан или исчез').toEqual([
        ...Array(before).keys(),
      ]);
    }
  });

  test('повторное нажатие добавляет ещё один кусок', async ({ page }) => {
    await open(page);
    for (const name of ['skills', 'about', 'json', 'contact', 'pdf'] as const) {
      const count = await chunks(page).count();
      await key(page, name).click();
      await expect(chunks(page)).toHaveCount(count + 1);
      await key(page, name).click();
      await expect(chunks(page)).toHaveCount(count + 2);
      const kinds = await chunkKinds(page);
      expect(kinds.slice(-2)).toEqual([PRINTS[name], PRINTS[name]]);
    }
  });

  test('«Опыт»: по одному месту за нажатие, от нового к старому, по кругу', async ({ page }) => {
    await open(page);
    const experience = key(page, 'experience');
    await expect(experience).toHaveAccessibleName(/0\/4/);
    const places = tape(page).locator('[data-chunk="experience"]');
    const order = [0, 1, 2, 3, 0];
    for (const [i, job] of order.entries()) {
      await experience.click();
      await expect(places).toHaveCount(i + 1);
      await expect(places.last()).toContainText(company(job));
      await expect(experience).toHaveAccessibleName(new RegExp(`${job + 1}/4`));
    }
    // строка «Опыт работы» со стажем стоит перед первым местом, в его куске
    await expect(places.first()).toContainText('Опыт работы');
    await expect(places.nth(1)).not.toContainText('Опыт работы');
  });
});

test.describe('§12 п.7: «Оторвать чек»', () => {
  test('не видна на исходном чеке, после нажатия только исходный чек и «0/4»', async ({ page }) => {
    await open(page);
    await expect(tearKey(page)).toBeHidden();
    await key(page, 'experience').click();
    await key(page, 'experience').click();
    await key(page, 'skills').click();
    await expect(chunks(page).last()).toHaveAttribute('data-chunk', 'skills');
    await expect(key(page, 'experience')).toHaveAccessibleName(/2\/4/);
    await expect(tearKey(page)).toBeVisible();
    await tearKey(page).click();
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt']);
    await expect(key(page, 'experience')).toHaveAccessibleName(/0\/4/);
    await expect(tearKey(page)).toBeHidden();
    // после отрыва клавиши печатают как обычно
    await key(page, 'experience').click();
    await expect(tape(page).locator('[data-chunk="experience"]')).toHaveCount(1);
    await expect(key(page, 'experience')).toHaveAccessibleName(/1\/4/);
  });
});

test.describe('§12 п.9: смена языка', () => {
  test('не сбрасывает ленту, куски показываются на новом языке', async ({ page }) => {
    await open(page);
    await key(page, 'experience').click();
    await key(page, 'skills').click();
    await key(page, 'contact').click();
    await expect(chunks(page).last()).toHaveAttribute('data-chunk', 'contact');
    const before = await chunkKinds(page);

    await langKey(page).click();
    await expect(keyboard(page)).toHaveAccessibleName('Keys');
    await expect.poll(() => chunkKinds(page)).toEqual(before);
    await expect(tape(page).locator('[data-chunk="experience"]').first()).toContainText(
      company(0, 'en'),
    );
    // подписи EN не проверяем: «Опыт» первая клавиша сетки (§4)
    await expect(keyboard(page).getByRole('button').first()).toHaveAccessibleName(/1\/4/);
  });
});
