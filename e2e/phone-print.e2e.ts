import type { Locator, Page } from '@playwright/test';
import { expect, key, open, tape, test } from './support/fixtures';
import {
  box,
  expectAtSlot,
  expectAtTop,
  expectPaperClean,
  frame,
  lines,
  lostLines,
  settled,
  watchPaper,
  wheel,
} from './support/paper';

/**
 * tz-print §8 п.4 и tz-fix-keys §12 п.2/п.6 на размерах docs/tz-mobile.md разд. 9.
 * Проверки те же, что в print.e2e.ts и queue.e2e.ts (там они идут на 390, 1024 и 1440 без правок).
 * Отличие одно — как долистывать: на телефоне, особенно на боку, область ленты бывает ниже
 * 200 px, и шаг колеса 300–400 px проносит строку мимо области за один кадр.
 */

/** Шаг колеса не больше половины области ленты: каждая строка побывает в области. */
async function step(page: Page): Promise<number> {
  const { slot, top } = await frame(page);
  return Math.min(300, (slot - top) / 2);
}

/** Листать вниз, пока кусок не вышел целиком: последняя строка и край куска у щели. */
async function scrollOut(page: Page, piece: Locator) {
  const dy = await step(page);
  const { slot: line } = await frame(page);
  for (let i = 0; i < 200; i += 1) {
    const { last } = await lines(piece);
    if (last <= line + 1 && (await box(piece)).bottom <= line + 3) break;
    await wheel(page, dy);
    await page.waitForTimeout(100);
  }
  await page.waitForTimeout(300);
}

test.describe('tz-print §8 п.4 на телефоне: длинный кусок', () => {
  test.beforeEach(({ api }) => {
    api.long = true;
  });

  test('первая строка у верха области, конца не видно; прокрутка вниз выводит остаток', async ({
    page,
  }) => {
    await watchPaper(page);
    await open(page);
    await settled(page);
    const start = (await frame(page)).slot;
    await key(page, 'experience').click();
    const piece = tape(page).locator('[data-chunk="experience"]');
    await expect(piece).toHaveCount(1);
    await settled(page);

    await expectAtTop(page, piece);

    await scrollOut(page, piece);
    await expectAtSlot(page, piece);
    expect((await frame(page)).slot).toBeCloseTo(start, 0);
    expect(await lostLines(piece), 'строки, которые так и не вышли').toEqual([]);
    await expectPaperClean(page);
  });
});

test.describe('§12 п.2 и п.6 на телефоне: сборка PDF заново (ответ сервера задержан)', () => {
  test.beforeEach(({ api }) => {
    api.mode = 'build';
  });

  test('после прокрутки ленты готовый кусок PDF не двигает ленту и выходит, когда долистали', async ({
    page,
    api,
  }) => {
    await open(page);
    // лента длиннее окна, чтобы было что прокручивать
    for (let i = 0; i < 4; i += 1) await key(page, 'experience').click();
    await expect(tape(page).locator('[data-chunk="experience"]')).toHaveCount(4);
    await page.waitForTimeout(1500);

    await key(page, 'pdf').click();
    await expect(key(page, 'pdf')).toHaveAttribute('aria-busy', 'true', { timeout: 1500 });
    const reference = tape(page).locator('[data-chunk="experience"]').last();
    const top = () => reference.evaluate((el) => el.getBoundingClientRect().top);
    const start = await top();
    const dy = await step(page);
    // прокрутить ленту вверх, а если она уже в начале — вниз
    for (let i = 0; i < 2; i += 1) await wheel(page, -dy);
    await page.waitForTimeout(800);
    if (Math.abs((await top()) - start) < 2) {
      for (let i = 0; i < 2; i += 1) await wheel(page, dy);
      await page.waitForTimeout(800);
    }
    const before = await top();
    expect(Math.abs(before - start), 'лента не прокрутилась колесом').toBeGreaterThan(50);

    api.finish();
    await expect(tape(page).locator('[data-chunk="pdf"]')).toHaveCount(1);
    await page.waitForTimeout(800);
    const after = await top();
    expect(Math.abs(after - before), 'лента сдвинулась к куску PDF').toBeLessThan(2);

    // tz-print §3 п.8: кусок остался в принтере и выходит, когда человек долистал до конца;
    // долистали — значит конец куска у щели, на низком окне кусок длиннее области
    const piece = tape(page).locator('[data-chunk="pdf"]');
    await scrollOut(page, piece);
    await settled(page);
    await expectAtSlot(page, piece);
  });
});
