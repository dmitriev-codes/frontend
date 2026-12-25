import type { Locator, Page } from '@playwright/test';
import { content } from './support/content';
import { chunks, expect, keyboard, markChunks, marks, tearKey, test } from './support/fixtures';
import { lines, settled, wheel } from './support/paper';
import {
  ALL_KEYS,
  IDENTITY,
  LANGS,
  LOCALE,
  boardCover,
  boxOf,
  expectInWindow,
  headTargets,
  mustRect,
  overlaps,
  phoneKey,
  rect,
  steady,
  textProblem,
  openPhone,
  type Lang,
  type Rect,
} from './support/phone';

/**
 * docs/tz-mobile.md разд. 9: схема телефона на 320×568, 360×640, 375×667, 390×844, 412×915,
 * 768×1024 и 844×390 (проекты m*, t768, l844 в playwright.config.ts), в RU и EN.
 * Каждая проверка — пункт ТЗ, а не снимок реализации. Разметка — e2e/support/phone.ts.
 */

function size(page: Page) {
  return page.viewportSize()!;
}

/** Телефон на боку: высота окна меньше 480 px (разд. 7). */
function lying(page: Page): boolean {
  return size(page).height < 480;
}

function near(actual: number, expected: number, tolerance: number, what: string) {
  expect(actual, `${what}: ${actual} вместо ${expected} ± ${tolerance}`).toBeGreaterThanOrEqual(
    expected - tolerance,
  );
  expect(actual, `${what}: ${actual} вместо ${expected} ± ${tolerance}`).toBeLessThanOrEqual(
    expected + tolerance,
  );
}

const receipt = (page: Page) => page.locator('#receipt [data-chunk="receipt"]');

/**
 * Верх бумаги (зубчатый край) над исходным чеком: верх ленты .tape (контракт с фронтендом А),
 * исходный чек на ней первым.
 */
async function paperTop(page: Page): Promise<number> {
  await expect(chunks(page).first()).toHaveAttribute('data-chunk', 'receipt');
  return (await boxOf(page.locator('#receipt .tape'))).top;
}

async function printAll(page: Page, lang: Lang) {
  const before = await chunks(page).count();
  for (const name of ALL_KEYS) await phoneKey(page, lang, name).click();
  await expect(chunks(page)).toHaveCount(before + ALL_KEYS.length, { timeout: 30_000 });
  await settled(page, 30_000);
}

/** Прокрутка ленты вверх до упора. */
async function scrollToStart(page: Page) {
  for (let i = 0; i < 4; i += 1) await wheel(page, -5000);
  await settled(page);
  await steady(page, '#receipt [data-chunk="receipt"]');
}

/** Страница не прокручена и не шире окна (п.1). */
async function expectPageStill(page: Page, when: string) {
  const m = await page.evaluate(() => {
    window.scrollTo(500, 500);
    const doc = document.documentElement;
    return {
      width: doc.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      height: doc.scrollHeight,
      x: window.scrollX,
      y: window.scrollY,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
    };
  });
  expect(m.width, `${when}: ширина содержимого не равна ширине окна`).toBe(m.innerWidth);
  expect(m.bodyWidth, `${when}: body шире окна`).toBeLessThanOrEqual(m.innerWidth);
  expect(m.height, `${when}: страница выше окна`).toBeLessThanOrEqual(m.innerHeight);
  expect([m.x, m.y], `${when}: страница прокрутилась`).toEqual([0, 0]);
}

for (const lang of LANGS) {
  test.describe(`tz-mobile §9, ${lang.toUpperCase()}`, () => {
    test.use({ locale: LOCALE[lang] });

    test('п.1: страница не прокручивается и не шире окна', async ({ page }) => {
      await openPhone(page, lang);
      await expectPageStill(page, 'при входе');
      // колесо над шапкой и над панелью тоже не двигает страницу
      for (const selector of ['[data-head]', '[data-panel]']) {
        const r = await mustRect(page, selector, selector);
        await page.mouse.move(r.left + r.width / 2, r.top + r.height / 2);
        await page.mouse.wheel(0, 600);
      }
      await page.waitForTimeout(300);
      await expectPageStill(page, 'после колеса над шапкой и панелью');
      await printAll(page, lang);
      await expectPageStill(page, 'после всех шести кусков');
    });

    test('п.2: шапка, щель и панель в окне и не пересекаются; «Оторвать чек» отдельно', async ({
      page,
    }) => {
      await openPhone(page, lang);
      await phoneKey(page, lang, 'skills').click();
      await expect(tearKey(page)).toBeVisible();
      await settled(page);

      const parts: [string, Rect][] = [
        ['шапка', await mustRect(page, '[data-head]', 'шапка')],
        ['щель', await mustRect(page, '[data-slot]', 'щель')],
        ['панель', await mustRect(page, '[data-panel]', 'панель')],
      ];
      for (const [what, r] of parts) await expectInWindow(page, r, what);
      for (let i = 0; i < parts.length; i += 1)
        for (let j = i + 1; j < parts.length; j += 1)
          expect(
            overlaps(parts[i]![1], parts[j]![1]),
            `${parts[i]![0]} пересекается с: ${parts[j]![0]}`,
          ).toBe(false);
      const [[, h], [, s], [, p]] = parts as [[string, Rect], [string, Rect], [string, Rect]];
      expect(h.bottom, 'щель выше шапки').toBeLessThanOrEqual(s.top + 0.5);
      expect(s.bottom, 'щель не над панелью').toBeLessThanOrEqual(p.top + 0.5);

      const tear = await boxOf(tearKey(page));
      await expectInWindow(page, tear, '«Оторвать чек»');
      expect(overlaps(tear, s), '«Оторвать чек» наезжает на щель').toBe(false);
      for (const button of await keyboard(page).getByRole('button').all()) {
        const label = (await button.textContent())?.trim();
        expect(overlaps(tear, await boxOf(button)), `«Оторвать чек» наезжает на «${label}»`).toBe(
          false,
        );
      }
    });

    test('п.3: область ленты от шапки до щели не меньше половины окна (на боку 200 px)', async ({
      page,
    }) => {
      await openPhone(page, lang);
      const h = await mustRect(page, '[data-head]', 'шапка');
      const s = await mustRect(page, '[data-slot]', 'щель');
      const f = await mustRect(page, '[data-feed]', 'область ленты');
      const need = lying(page) ? 200 : size(page).height / 2;
      expect(s.top - h.bottom, `от шапки до щели меньше ${need} px`).toBeGreaterThanOrEqual(need);
      // разд. 6 п.1: область ленты — всё от низа шапки до щели
      near(f.top, h.bottom, 1, 'верх области ленты не у низа шапки');
      near(f.bottom, s.top, 1, 'низ области ленты не у щели');
    });

    test('п.4: ссылки шапки и подписи клавиш целиком, одной строкой', async ({ page }) => {
      await openPhone(page, lang);
      const problems: string[] = [];
      const check = async (locator: Locator, what: string) => {
        await expect(locator, `${what}: нет`).toHaveCount(1);
        const problem = await textProblem(locator);
        if (problem) problems.push(problem);
      };
      for (const [name, target] of await headTargets(page, lang)) await check(target, name);
      for (const name of ALL_KEYS) await check(phoneKey(page, lang, name), `клавиша ${name}`);
      // подпись со счётчиком
      for (let i = 0; i < 4; i += 1) await phoneKey(page, lang, 'experience').click();
      await expect(phoneKey(page, lang, 'experience')).toHaveText(/4\/4/);
      await settled(page, 30_000);
      await check(phoneKey(page, lang, 'experience'), 'клавиша «Опыт 4/4»');
      await check(tearKey(page), '«Оторвать чек»');
      expect(problems).toEqual([]);
    });

    test('п.5: при входе ник, имя и должность видны; табло показано строго по §5 п.5', async ({
      page,
      context,
    }) => {
      await openPhone(page, lang);
      for (const text of IDENTITY[lang]) {
        const el = receipt(page).getByText(text).first();
        await expect(el, `«${text}» нет на чеке`).toBeVisible();
        expect(await textProblem(el, { wrap: true })).toBeNull();
      }

      const h = await mustRect(page, '[data-head]', 'шапка');
      const s = await mustRect(page, '[data-slot]', 'щель');
      const shown = await rect(page, '[data-board]');
      // табло стоит без счётчика «1/6» и линейки (разд. 5 п.2)
      await expect(page.getByText(/^\d+\/6$/).filter({ visible: true })).toHaveCount(0);

      let expected: boolean | null = false;
      let why = 'телефон на боку: табло не показывается (разд. 7)';
      if (!lying(page)) {
        // высота табло зависит только от ширины (разд. 5 п.3): меряем в высоком окне той же ширины
        const probe = await context.newPage();
        await probe.setViewportSize({ width: size(page).width, height: 2000 });
        await openPhone(probe, lang);
        const tall = await mustRect(probe, '[data-board]', 'табло в окне высотой 2000 px');
        await probe.close();
        const rest = s.top - h.bottom - tall.height;
        // «после табло бумаге остаётся меньше 200 px»; отступ 12 px под табло (разд. 6 п.2)
        // даёт полосу 200–212 px, где верны оба исхода
        expected = rest >= 212 ? true : rest < 200 ? false : null;
        why = `под табло высотой ${tall.height} px до щели остаётся ${rest} px`;
      }
      if (expected !== null)
        expect(shown !== null, `табло ${shown ? 'показано' : 'скрыто'}: ${why}`).toBe(expected);

      // разд. 6 п.2: верх исходного чека под табло с отступом 12 px, табло открыто
      const top = await paperTop(page);
      if (shown) {
        near(top, shown.bottom + 12, 4, 'верх исходного чека не под табло');
        expect(await boardCover(page), 'табло при входе закрыто бумагой').not.toContain(true);
      } else {
        expect(top, 'верх исходного чека выше шапки').toBeGreaterThanOrEqual(h.bottom - 0.5);
        expect(top, 'бумага не начинается сразу под шапкой').toBeLessThanOrEqual(h.bottom + 16);
      }
    });

    test('п.6: после «Опыт» первая строка куска под шапкой, табло закрыто, щель на месте', async ({
      page,
      api,
    }) => {
      api.long = true;
      await openPhone(page, lang);
      const before = await mustRect(page, '[data-slot]', 'щель');
      await phoneKey(page, lang, 'experience').click();
      const piece = page.locator('#receipt [data-chunk="experience"]');
      await expect(piece).toHaveCount(1);
      await settled(page, 30_000);

      const h = await mustRect(page, '[data-head]', 'шапка');
      const { first } = await lines(piece);
      expect(first, 'первая строка куска ушла под шапку').toBeGreaterThanOrEqual(h.bottom - 1);
      expect(first, 'первая строка куска не сразу под шапкой').toBeLessThan(h.bottom + 40);
      if (await rect(page, '[data-board]'))
        expect(await boardCover(page), 'табло не закрыто бумагой').not.toContain(false);
      const after = await mustRect(page, '[data-slot]', 'щель');
      near(after.top, before.top, 1, 'щель сдвинулась');
      await expectInWindow(page, after, 'щель');
    });

    test('п.7: прокрутка вверх до упора — верх исходного чека под табло, табло видно', async ({
      page,
      api,
    }) => {
      api.long = true;
      await openPhone(page, lang);
      const entry = await rect(page, '[data-board]');
      await phoneKey(page, lang, 'experience').click();
      await expect(page.locator('#receipt [data-chunk="experience"]')).toHaveCount(1);
      await settled(page, 30_000);
      await scrollToStart(page);

      const h = await mustRect(page, '[data-head]', 'шапка');
      const shown = await rect(page, '[data-board]');
      expect(shown !== null, 'табло показано не так, как при входе').toBe(entry !== null);
      const top = await paperTop(page);
      if (shown) {
        near(top, shown.bottom + 12, 4, 'верх исходного чека не под табло');
        expect(await boardCover(page), 'табло закрыто бумагой').not.toContain(true);
      } else {
        expect(top).toBeGreaterThanOrEqual(h.bottom - 0.5);
        expect(top, 'верх исходного чека не под шапкой').toBeLessThanOrEqual(h.bottom + 16);
      }
    });

    test('п.8: табло и шапка не двигаются при печати и прокрутке ленты', async ({ page, api }) => {
      api.long = true;
      // замер на каждом кадре: бокс шапки, табло, щели и панели (или «нет»)
      await page.addInitScript(() => {
        const state = { frames: 0, moves: [] as string[], base: {} as Record<string, string> };
        (window as unknown as { __still: typeof state }).__still = state;
        const half = (v: number) => Math.round(v * 2) / 2;
        const tick = () => {
          state.frames += 1;
          for (const sel of ['[data-head]', '[data-board]', '[data-slot]', '[data-panel]']) {
            const el = document.querySelector(sel);
            const r = el?.getBoundingClientRect();
            const now =
              r && r.width >= 1 && r.height >= 1
                ? [r.top, r.left, r.width, r.height].map(half).join(',')
                : 'нет';
            const was = state.base[sel];
            if (was === undefined) state.base[sel] = now;
            else if (was !== now && state.moves.length < 20)
              state.moves.push(`${sel}: ${was} → ${now}`);
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      await openPhone(page, lang);
      await page.evaluate(() => {
        const state = (window as unknown as { __still: { moves: string[]; base: object } }).__still;
        state.moves = [];
        state.base = {};
      });

      await phoneKey(page, lang, 'experience').click();
      await settled(page, 30_000);
      await wheel(page, 1500);
      await settled(page);
      await printAll(page, lang);
      await scrollToStart(page);
      await wheel(page, 800);
      await settled(page);

      const state = await page.evaluate(
        () => (window as unknown as { __still: { frames: number; moves: string[] } }).__still,
      );
      expect(state.frames, 'замер кадров не работал').toBeGreaterThan(10);
      expect(state.moves).toEqual([]);
    });

    test('п.9: ни одна строка чека не выходит за край бумаги (все шесть кусков)', async ({
      page,
    }) => {
      await openPhone(page, lang);
      await printAll(page, lang);
      expect(await outOfPaper(page)).toEqual([]);
    });

    test('п.9: длинные почта, названия и ссылки тоже не выходят за край бумаги', async ({
      page,
    }) => {
      await page.route(/\/api\/content/, (route) => {
        const data = content(lang);
        const c = data.content as unknown as {
          contacts: { kind: string; value: string }[];
          jobs: { company: string; short_name: string; position: string; items: string[] }[];
          skills: { name: string; level: string }[];
          links: { title: string; url: string }[];
        };
        const email = c.contacts.find((item) => item.kind === 'email')!;
        email.value = 'firstname.lastname.very-long-mailbox@subdomain.example-company.com';
        const job = c.jobs[0]!;
        job.company = job.short_name =
          lang === 'en'
            ? 'Limited Liability Company “A Remarkably Long Company Name Holding”'
            : 'Общество с ограниченной ответственностью «Очень длинное название компании»';
        job.position =
          lang === 'en' ? 'Senior Backend Infrastructure Engineer' : 'Ведущий инженер-программист';
        job.items = [
          lang === 'en'
            ? 'Moved https://internal.example-company.com/very/long/path/to/service-registry to Kubernetes'
            : 'Перевёл https://internal.example-company.com/very/long/path/to/service-registry в Kubernetes',
        ];
        c.skills.push({ name: 'PostgreSQL/TimescaleDB/ClickHouse', level: c.skills[0]!.level });
        return route.fulfill({ json: data });
      });
      await openPhone(page, lang);
      await printAll(page, lang);
      expect(await outOfPaper(page)).toEqual([]);
    });

    test('п.10: поворот 390×844 → 844×390 → 390×844 — куски на месте, ничего не перепечатано', async ({
      page,
    }, testInfo) => {
      test.skip(testInfo.project.name !== 'm390', 'поворот проверяется с 390 × 844');
      await openPhone(page, lang);
      for (const name of ['experience', 'skills', 'about'] as const)
        await phoneKey(page, lang, name).click();
      await expect(chunks(page)).toHaveCount(4);
      await settled(page, 30_000);
      const count = await markChunks(page);
      const kinds = await chunks(page).evaluateAll((n) =>
        n.map((e) => e.getAttribute('data-chunk')),
      );
      await page.evaluate(() => {
        const w = window as unknown as { __fed: number };
        w.__fed = 0;
        const feedEl = document.querySelector('[data-feed]')!;
        new MutationObserver(() => {
          if (feedEl.hasAttribute('data-feeding')) w.__fed += 1;
        }).observe(feedEl, { attributes: true, attributeFilter: ['data-feeding'] });
      });

      for (const viewport of [
        { width: 844, height: 390 },
        { width: 390, height: 844 },
      ]) {
        await page.setViewportSize(viewport);
        await page.waitForTimeout(500);
        await settled(page);
        const at = `${viewport.width}×${viewport.height}`;
        expect(await marks(page), `${at}: куски перепечатаны`).toEqual(
          Array.from({ length: count }, (_, i) => i),
        );
        expect(
          await chunks(page).evaluateAll((n) => n.map((e) => e.getAttribute('data-chunk'))),
          `${at}: порядок кусков`,
        ).toEqual(kinds);
        expect(
          await page.evaluate(() => (window as unknown as { __fed: number }).__fed),
          `${at}: принтер снова подавал бумагу`,
        ).toBe(0);
        await expectInWindow(page, await mustRect(page, '[data-slot]', 'щель'), `${at}: щель`);
        await expectPageStill(page, at);
      }
    });

    test('разд. 4 п.6, разд. 7 п.4: ссылки шапки от 44 px по высоте, кегль клавиш от 16 px', async ({
      page,
    }) => {
      await openPhone(page, lang);
      for (const [name, target] of await headTargets(page, lang)) {
        const r = await boxOf(target);
        expect(r.height, `«${name}»: область нажатия ниже 44 px`).toBeGreaterThanOrEqual(44);
      }
      const fonts = await keyboard(page).evaluate((group) =>
        [...group.querySelectorAll('button, button *')]
          .filter((el) => (el.textContent ?? '').trim() !== '')
          .map((el) => ({
            text: (el.textContent ?? '').trim(),
            size: parseFloat(getComputedStyle(el).fontSize),
          })),
      );
      expect(fonts.filter((f) => f.size < 16)).toEqual([]);
    });

    test('разд. 7: на боку шапка в одну строку с «Оторвать чек», табло нет, клавиши в ряд по 40 px', async ({
      page,
    }) => {
      test.skip(!lying(page), 'только телефон на боку');
      await openPhone(page, lang);
      expect(await rect(page, '[data-board]'), 'табло показано на боку').toBeNull();
      await phoneKey(page, lang, 'skills').click();
      await expect(tearKey(page)).toBeVisible();
      await settled(page);
      const h = await mustRect(page, '[data-head]', 'шапка');
      const tear = await boxOf(tearKey(page));
      expect(
        tear.top >= h.top - 0.5 && tear.bottom <= h.bottom + 0.5,
        '«Оторвать чек» не в шапке',
      ).toBe(true);
      const row = [...(await headTargets(page, lang)).map(([, l]) => l), tearKey(page)];
      const tops = await Promise.all(
        row.map(async (l) => (await boxOf(l)).top + (await boxOf(l)).height / 2),
      );
      expect(Math.max(...tops) - Math.min(...tops), 'шапка не в одну строку').toBeLessThan(4);
      const keys = await Promise.all((await keyboard(page).getByRole('button').all()).map(boxOf));
      expect(keys).toHaveLength(6);
      const centers = keys.map((k) => k.top + k.height / 2);
      expect(Math.max(...centers) - Math.min(...centers), 'клавиши не в один ряд').toBeLessThan(1);
      for (const k of keys) near(k.height, 40, 1, 'высота клавиши');
    });

    test('разд. 7: на планшете шапка, лента и панель не шире 560 px и по центру', async ({
      page,
    }) => {
      const { width } = size(page);
      // высота меньше 480 px — телефон на боку (разд. 7), у него своя шапка в одну строку
      test.skip(width < 721 || width > 1023 || lying(page), 'только планшет');
      await openPhone(page, lang);
      for (const selector of ['[data-head]', '[data-feed]', '[data-panel]']) {
        const r = await mustRect(page, selector, selector);
        expect(r.width, `${selector} шире 560 px`).toBeLessThanOrEqual(560.5);
        near((r.left + r.right) / 2, width / 2, 1, `${selector} не по центру`);
      }
    });
  });
}

/** Строки и картинки кусков за краем бумаги (куска) или кусок шире области ленты. */
async function outOfPaper(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const area = document.querySelector('[data-feed]')!.getBoundingClientRect();
    const out: string[] = [];
    for (const piece of document.querySelectorAll('#receipt [data-chunk]')) {
      const kind = piece.getAttribute('data-chunk');
      const p = piece.getBoundingClientRect();
      if (p.left < area.left - 0.5 || p.right > area.right + 0.5 || p.left < -0.5)
        out.push(`${kind}: кусок шире области ленты`);
      if (p.right > window.innerWidth + 0.5) out.push(`${kind}: кусок шире окна`);
      const walker = document.createTreeWalker(piece, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = (node.textContent ?? '').trim();
        if (!text) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const outside = [...range.getClientRects()].some(
          (r) => r.width > 0.5 && (r.left < p.left - 0.5 || r.right > p.right + 0.5),
        );
        if (outside) out.push(`${kind}: «${text.slice(0, 40)}» за краем бумаги`);
      }
      // обрезка: содержимое шире рамки с overflow (по одной записи на рамку)
      for (const el of [piece, ...piece.querySelectorAll('*')]) {
        const style = getComputedStyle(el);
        if (style.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 0.5) {
          const text = (el.textContent ?? '').trim().slice(0, 40);
          out.push(
            `${kind}: «${text}» обрезан (шире рамки на ${el.scrollWidth - el.clientWidth} px)`,
          );
        }
      }
      for (const media of piece.querySelectorAll('img, svg, canvas')) {
        const r = media.getBoundingClientRect();
        if (r.left < p.left - 0.5 || r.right > p.right + 0.5)
          out.push(`${kind}: ${media.tagName.toLowerCase()} за краем бумаги`);
      }
    }
    return out;
  });
}
