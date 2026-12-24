import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import {
  chunkKinds,
  chunks,
  expect,
  key,
  open,
  tape,
  test,
  type KeyName,
} from './support/fixtures';
import {
  expectAtSlot,
  expectAtTop,
  expectFed,
  expectPaperClean,
  feed,
  frame,
  lines,
  lostLines,
  settled,
  slot,
  watchPaper,
  wheel,
} from './support/paper';

async function slotTop(page: Page): Promise<number> {
  return (await frame(page)).slot;
}

/** Щель целиком в окне. */
async function expectSlotOnScreen(page: Page) {
  const r = await slot(page).boundingBox();
  const height = page.viewportSize()?.height ?? 0;
  expect(r, 'щели нет').not.toBeNull();
  expect(r!.y).toBeGreaterThanOrEqual(0);
  expect(r!.y + r!.height, 'щель ниже окна').toBeLessThanOrEqual(height + 0.5);
}

async function press(page: Page, name: KeyName) {
  await key(page, name).click();
}

test.describe('tz-print §8 п.1: щель на одном месте', () => {
  test('при короткой ленте, при длинной и при любой прокрутке', async ({ page }) => {
    await open(page);
    await settled(page);
    await expectSlotOnScreen(page);
    const start = await slotTop(page);

    for (let i = 0; i < 4; i += 1) await press(page, 'experience');
    await press(page, 'about');
    await expect(tape(page).locator('[data-chunk="about"]')).toHaveCount(1);
    await settled(page);
    await expectSlotOnScreen(page);
    expect(await slotTop(page)).toBeCloseTo(start, 0);

    for (const dy of [-400, -100000, 300, 100000]) {
      await wheel(page, dy);
      await page.waitForTimeout(400);
      await expectSlotOnScreen(page);
      expect(await slotTop(page), `щель сдвинулась после прокрутки на ${dy}`).toBeCloseTo(start, 0);
    }
  });
});

test.describe('tz-print §8 п.2: новая строка появляется у щели', () => {
  test('все шесть кусков и «Опыт» четыре раза: ни одна строка не появилась выше щели', async ({
    page,
  }) => {
    await watchPaper(page);
    await open(page);
    const order: KeyName[] = ['experience', 'skills', 'about', 'pdf', 'json', 'contact'];
    for (const name of order) {
      await press(page, name);
      await settled(page);
    }
    for (let i = 0; i < 3; i += 1) await press(page, 'experience');
    await expect(tape(page).locator('[data-chunk="experience"]')).toHaveCount(4);
    await settled(page);
    await expectPaperClean(page);
  });

  test('быстрые нажатия подряд: строки всё равно выходят из щели', async ({ page }) => {
    await watchPaper(page);
    await open(page);
    for (const name of ['about', 'skills', 'json', 'contact'] as const) await press(page, name);
    await expect
      .poll(() => chunkKinds(page))
      .toEqual(['receipt', 'about', 'skills', 'json', 'contact']);
    await settled(page);
    await expectPaperClean(page);
  });
});

test.describe('tz-print §8 п.3: короткий кусок', () => {
  test('после печати его последняя строка стоит у щели', async ({ page }) => {
    await open(page);
    for (const name of ['skills', 'about', 'contact'] as const) {
      await press(page, name);
      await settled(page);
      await expectFed(page, chunks(page).last());
    }
  });
});

test.describe('tz-print §8 п.4: длинный кусок', () => {
  test.beforeEach(({ api }) => {
    api.long = true;
  });

  test('первая строка у верха области, конца не видно; прокрутка вниз выводит остаток', async ({
    page,
  }) => {
    await watchPaper(page);
    await open(page);
    await settled(page);
    const start = await slotTop(page);
    await press(page, 'experience');
    const piece = tape(page).locator('[data-chunk="experience"]');
    await expect(piece).toHaveCount(1);
    await settled(page);

    await expectAtTop(page, piece);
    const { slot: line } = await frame(page);

    // прокрутка вниз: остаток выходит из щели, щель на месте
    const step = Math.min(300, (line - (await frame(page)).top) / 2);
    for (let i = 0; i < 80; i += 1) {
      await wheel(page, step);
      await page.waitForTimeout(100);
    }
    await page.waitForTimeout(300);
    await expectAtSlot(page, piece);
    expect(await slotTop(page)).toBeCloseTo(start, 0);
    expect(await lostLines(piece), 'строки, которые так и не вышли').toEqual([]);
    await expectPaperClean(page);
  });
});

test.describe('tz-print §8 п.5: нажатие при невышедшем остатке', () => {
  test.beforeEach(({ api }) => {
    api.long = true;
  });

  test('остаток протянут, новый кусок напечатан, ни одна строка не потеряна', async ({ page }) => {
    await watchPaper(page);
    await open(page);
    await press(page, 'experience');
    const piece = tape(page).locator('[data-chunk="experience"]');
    await expect(piece).toHaveCount(1);
    await settled(page);
    expect((await lines(piece)).last).toBeGreaterThan((await frame(page)).slot + 1);

    await press(page, 'skills');
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt', 'experience', 'skills']);
    await settled(page);
    await expectAtSlot(page, chunks(page).last());
    // длинный кусок вышел целиком: каждая его строка побывала в области ленты
    expect(await lostLines(piece), 'строки остатка не вышли из щели').toEqual([]);
    const { slot: line } = await frame(page);
    expect((await lines(piece)).last).toBeLessThanOrEqual(line + 1);
    await expectPaperClean(page);
  });
});

test.describe('tz-print §8 п.6: рука важнее принтера', () => {
  test.beforeEach(({ api }) => {
    api.long = true;
  });

  test('прокрутка во время подачи останавливает подачу', async ({ page }) => {
    await open(page);
    await settled(page);
    await press(page, 'experience');
    const piece = tape(page).locator('[data-chunk="experience"]');
    await expect(feed(page)).toHaveAttribute('data-feeding', /.*/, { timeout: 1000 });
    // дать бумаге выйти, чтобы было куда листать назад
    await expect
      .poll(() => feed(page).evaluate((el) => el.scrollTop), { timeout: 3000 })
      .toBeGreaterThan(400);
    const before = (await lines(piece)).first;
    await wheel(page, -250);
    await expect(feed(page), 'подача не остановилась').not.toHaveAttribute('data-feeding', /.*/, {
      timeout: 500,
    });
    await page.waitForTimeout(200);
    const stopped = (await lines(piece)).first;
    expect(Math.abs(stopped - before), 'прокрутка рукой не сдвинула бумагу').toBeGreaterThan(20);
    // бумагу из-под руки не выдёргивает: дальше она стоит
    await page.waitForTimeout(1200);
    expect((await lines(piece)).first, 'бумага поехала сама').toBeCloseTo(stopped, 0);
  });
});

test.describe('tz-print §8 п.7: нет шторки и прокрутки к куску', () => {
  test('в коде и стилях нет reveal, clip-path на кусках и scrollIntoView', async ({ page }) => {
    const root = fileURLToPath(new URL('../src', import.meta.url));
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(tsx?|css)$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(path);
      }
    };
    walk(root);
    const found = files.flatMap((path) =>
      readFileSync(path, 'utf8')
        .split('\n')
        .map((text, i) => ({ path, line: i + 1, text }))
        .filter(({ text }) => /\breveal\b|scrollIntoView/.test(text)),
    );
    expect(found).toEqual([]);

    // clip-path на куске и его строках во время печати и после
    await open(page);
    const clipped = () =>
      tape(page).evaluate((receipt) =>
        [...receipt.querySelectorAll('[data-chunk], [data-chunk] *')]
          .filter((el) => getComputedStyle(el).clipPath !== 'none')
          .map((el) => el.outerHTML.slice(0, 80)),
      );
    await press(page, 'about');
    await page.waitForTimeout(100);
    expect(await clipped()).toEqual([]);
    await settled(page);
    expect(await clipped()).toEqual([]);
  });
});

test.describe('tz-print §8 п.9: без анимаций', () => {
  test.use({ reducedMotion: 'reduce' });

  test('короткий и длинный кусок сразу в конечном положении', async ({ page, api }) => {
    api.long = true;
    await open(page);
    await settled(page, 300);
    await press(page, 'skills');
    const skills = tape(page).locator('[data-chunk="skills"]');
    await expect(skills).toHaveCount(1, { timeout: 300 });
    await settled(page, 300);
    await expectAtSlot(page, skills);
    const at = await lines(skills);
    await page.waitForTimeout(800);
    expect(await lines(skills)).toEqual(at);

    await press(page, 'experience');
    const piece = tape(page).locator('[data-chunk="experience"]');
    await expect(piece).toHaveCount(1, { timeout: 300 });
    await settled(page, 300);
    const { top } = await frame(page);
    expect((await lines(piece)).first).toBeLessThan(top + 40);
    expect((await lines(piece)).first).toBeGreaterThanOrEqual(top - 1);
  });
});
