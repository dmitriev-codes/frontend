import { expect, key, keyboard, open, tape, test, type Api } from './support/fixtures';
import type { Page } from '@playwright/test';

/** Всё содержимое клавиши (подпись и счётчик) внутри её рамки. */
async function overflowing(page: Page): Promise<string[]> {
  return keyboard(page).evaluate((group) =>
    [...group.querySelectorAll('button')]
      .filter((button) => {
        const box = button.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(button);
        const text = range.getBoundingClientRect();
        return (
          button.scrollWidth > button.clientWidth ||
          text.left < box.left - 0.5 ||
          text.right > box.right + 0.5 ||
          text.top < box.top - 0.5 ||
          text.bottom > box.bottom + 0.5
        );
      })
      .map((button) => button.textContent?.trim() ?? ''),
  );
}

async function building(page: Page, api: Api) {
  api.mode = 'build';
  await key(page, 'pdf').click();
  await expect(key(page, 'pdf')).toHaveAttribute('aria-busy', 'true');
  api.advance(6);
  await expect(key(page, 'pdf')).toHaveAccessibleName(/6\/7/);
}

test.describe('§4: подпись и счётчик помещаются в клавишу', () => {
  test('RU: «Опыт 1/4» и «PDF 6/7»', async ({ page, api }) => {
    await open(page);
    await key(page, 'experience').click();
    await building(page, api);
    expect(await overflowing(page)).toEqual([]);
  });

  test('EN: «Experience 1/4» и «PDF 6/7»', async ({ page, api }) => {
    await open(page);
    await page.getByRole('button', { name: 'Switch to English' }).click();
    await expect(keyboard(page)).toHaveAccessibleName('Keys');
    await keyboard(page).getByRole('button').first().click();
    await expect(keyboard(page).getByRole('button').first()).toHaveAccessibleName(/1\/4/);
    await building(page, api);
    expect(await overflowing(page)).toEqual([]);
  });
});

test.describe('§5, §7: подписи ссылок на ленте', () => {
  for (const lang of ['ru', 'en'] as const) {
    test(`${lang}: подписи ссылок в кусках PDF и JSON`, async ({ page }) => {
      await open(page);
      if (lang === 'en') {
        await page.getByRole('button', { name: 'Switch to English' }).click();
        await expect(keyboard(page)).toHaveAccessibleName('Keys');
      }
      await key(page, 'pdf').click();
      await key(page, 'json').click();
      const verb = lang === 'ru' ? 'Открыть' : 'Open';
      const pdfLink = tape(page).locator('[data-chunk="pdf"] a');
      const jsonLink = tape(page).locator('[data-chunk="json"] a');
      await expect(pdfLink).toHaveText(`${verb} resume.pdf`);
      await expect(jsonLink).toHaveText(`${verb} JSON`);
      for (const link of [pdfLink, jsonLink]) {
        await expect(link).toHaveAttribute('target', '_blank');
        await expect(link).toHaveCSS('text-decoration-line', /underline/);
      }
    });
  }
});
