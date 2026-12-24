import { expect, isPhone, key, keyboard, open, tape, test } from './support/fixtures';

test.describe('§12 п.10: раскладка по ширине', () => {
  test('от 1024 px касса и лента рядом, до 1023 px клавиатура закреплена внизу', async ({
    page,
  }) => {
    await open(page);
    // лента длиннее окна
    for (let i = 0; i < 4; i += 1) await key(page, 'experience').click();
    await key(page, 'about').click();
    await expect(tape(page).locator('[data-chunk="about"]')).toHaveCount(1);
    await page.waitForTimeout(1000);

    const box = async () => {
      const keys = await keyboard(page).boundingBox();
      const receipt = await tape(page).boundingBox();
      if (!keys || !receipt) throw new Error('нет клавиатуры или ленты');
      return { keys, receipt };
    };
    const height = page.viewportSize()?.height ?? 0;

    if (!isPhone(page)) {
      const { keys, receipt } = await box();
      expect(keys.x + keys.width, 'клавиатура заходит на ленту').toBeLessThanOrEqual(receipt.x);
      // касса стоит на месте при прокрутке
      await page.mouse.move((page.viewportSize()?.width ?? 0) * 0.75, height / 2);
      await page.mouse.wheel(0, -600);
      await page.waitForTimeout(500);
      const scrolled = await box();
      expect(scrolled.keys.y).toBeCloseTo(keys.y, 0);
      expect(scrolled.keys.y + scrolled.keys.height).toBeLessThanOrEqual(height);
      return;
    }

    for (const y of [0, 600, 100000]) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      await page.waitForTimeout(300);
      const { keys } = await box();
      expect(keys.y + keys.height, `клавиатура не у низа окна (scrollY ${y})`).toBeLessThanOrEqual(
        height,
      );
      expect(keys.y + keys.height, `клавиатура не у низа окна (scrollY ${y})`).toBeGreaterThan(
        height - 80,
      );
    }
    // «клавиатура сверху, лента под ней» не бывает: лента начинается выше клавиатуры
    await page.evaluate(() => window.scrollTo(0, 0));
    const { keys, receipt } = await box();
    expect(receipt.y).toBeLessThan(keys.y);
  });
});

test.describe('§12 п.11: ссылка «Резюме»', () => {
  test('первая в строке ссылок, видна на первом экране, открывает PDF на языке сайта', async ({
    page,
    context,
    api,
  }, testInfo) => {
    await open(page);
    const links = page.locator('nav.app-links a');
    const resume = links.first();
    await expect(resume).toHaveText('Резюме');
    await expect(links.nth(1)).toHaveText('GitHub');

    // §12 п.11 требует первый экран при 390 и 1440 px
    if (testInfo.project.name !== 'w1024') {
      const box = await resume.boundingBox();
      const height = page.viewportSize()?.height ?? 0;
      expect(box, 'ссылки «Резюме» нет на экране').not.toBeNull();
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height, 'ссылка «Резюме» ниже первого экрана').toBeLessThanOrEqual(
        height,
      );
      const covered = await resume.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !(hit && el.contains(hit));
      });
      expect(covered, 'ссылка «Резюме» закрыта').toBe(false);
    }

    for (const lang of ['ru', 'en'] as const) {
      if (lang === 'en') {
        await page.getByRole('button', { name: 'Switch to English' }).click();
        await expect(keyboard(page)).toHaveAccessibleName('Keys');
      }
      const link = page.locator('nav.app-links a').first();
      await expect(link).toHaveAttribute('target', '_blank');
      const [popup] = await Promise.all([context.waitForEvent('page'), link.click()]);
      await expect.poll(() => popup.url()).not.toBe('about:blank');
      const url = new URL(popup.url());
      expect(url.pathname).toMatch(/\/resume\.pdf$/);
      expect(url.searchParams.get('lang')).toBe(lang);
      // вкладка открыла сам файл: запрос ушёл в подменённый API, тот ответил application/pdf
      await expect.poll(() => api.requests).toContain(`GET /resume.pdf?lang=${lang}`);
      await popup.close();
    }
  });
});
