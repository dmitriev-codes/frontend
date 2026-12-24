import {
  chunkKinds,
  chunks,
  expect,
  key,
  keyboard,
  open,
  STEP_TEXT_RU,
  tape,
  test,
} from './support/fixtures';
import { expectAtSlot, expectFed, settled, wheel } from './support/paper';

test.describe('§12 п.6: один принтер и очередь', () => {
  test('два быстрых нажатия дают два куска в том же порядке, клавиатура не блокируется', async ({
    page,
  }) => {
    await open(page);
    const skills = key(page, 'skills');
    const about = key(page, 'about');
    await skills.click();
    // клавиатура во время печати: клавиши доступны и не бледнеют
    for (const button of await keyboard(page).getByRole('button').all()) {
      await expect(button).toBeEnabled();
      await expect(button).not.toHaveAttribute('aria-disabled', 'true');
      await expect(button).not.toHaveAttribute('aria-busy', 'true');
      await expect(button).toHaveCSS('opacity', '1');
    }
    await about.click();
    await key(page, 'json').click();
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt', 'skills', 'about', 'json']);
  });
});

test.describe('§12 п.2 и п.6: сборка PDF заново (ответ сервера задержан)', () => {
  test.beforeEach(({ api }) => {
    api.mode = 'build';
  });

  test('счётчик за 1,5 с, лента не ждёт, «Навыки» сразу, второго запроса нет', async ({
    page,
    api,
    watch,
  }) => {
    await open(page);
    const url = page.url();
    const pdf = key(page, 'pdf');
    await pdf.click();

    // счётчик на клавише не позже чем через 1,5 с, клавиша занята
    await expect(pdf).toHaveAttribute('aria-busy', 'true', { timeout: 1500 });
    await expect(pdf).toHaveAccessibleName(/1\/7/, { timeout: 1500 });
    const opacity = Number(await pdf.evaluate((el) => getComputedStyle(el).opacity));
    expect(opacity, 'занятая клавиша не полупрозрачная').toBeLessThan(1);

    // счётчик идёт по шагам из ответа сервера
    for (const step of [3, 5]) {
      api.advance(step);
      await expect(pdf).toHaveAccessibleName(new RegExp(`${step}/7`));
    }
    // на ленте нет ни куска PDF, ни строк сборки
    await expect(tape(page).locator('[data-chunk="pdf"]')).toHaveCount(0);
    for (const text of STEP_TEXT_RU) await expect(tape(page)).not.toContainText(text);

    // остальные клавиши работают
    await key(page, 'skills').click();
    await expect(chunks(page).last()).toHaveAttribute('data-chunk', 'skills', { timeout: 1500 });

    // повторное нажатие занятой клавиши ничего не запускает
    await pdf.click({ force: true });
    await page.waitForTimeout(500);
    expect(api.posts).toBe(1);

    api.finish();
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt', 'skills', 'pdf']);
    const piece = chunks(page).last();
    for (const text of STEP_TEXT_RU) await expect(piece).toContainText(text);
    await expect(pdf).not.toHaveAttribute('aria-busy', 'true');
    await expect(pdf).not.toHaveAccessibleName(/\d\/7/);
    expect(page.url()).toBe(url);
    expect(watch.popups).toHaveLength(0);
    expect(watch.downloads).toBe(0);
  });

  test('без других действий готовый кусок PDF выходит из щели', async ({ page, api }) => {
    await open(page);
    await key(page, 'pdf').click();
    await expect(key(page, 'pdf')).toHaveAttribute('aria-busy', 'true', { timeout: 1500 });
    api.finish();
    const piece = tape(page).locator('[data-chunk="pdf"]');
    await expect(piece).toHaveCount(1);
    await settled(page);
    await expectFed(page, piece);
  });

  // tz-print §3.8: нажатие другой клавиши не «читает», кусок PDF выходит из щели как обычно
  test('после нажатия другой клавиши готовый кусок PDF выходит из щели', async ({ page, api }) => {
    await open(page);
    for (let i = 0; i < 4; i += 1) await key(page, 'experience').click();
    await expect(tape(page).locator('[data-chunk="experience"]')).toHaveCount(4);
    await page.waitForTimeout(1500);
    await key(page, 'pdf').click();
    await expect(key(page, 'pdf')).toHaveAttribute('aria-busy', 'true', { timeout: 1500 });
    await key(page, 'about').click();
    const about = tape(page).locator('[data-chunk="about"]');
    await settled(page);
    await expectFed(page, about);

    api.finish();
    const piece = tape(page).locator('[data-chunk="pdf"]');
    await expect(piece).toHaveCount(1);
    await settled(page);
    await expectFed(page, piece);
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
    // колесо над лентой: справа на двух колонках, сверху на телефоне
    const width = page.viewportSize()?.width ?? 0;
    await page.mouse.move(width > 1023 ? width * 0.75 : width / 2, 120);
    const top = () => reference.evaluate((el) => el.getBoundingClientRect().top);
    const start = await top();
    // прокрутить ленту вверх, а если она уже в начале — вниз
    await page.mouse.wheel(0, -400);
    await page.waitForTimeout(800);
    if (Math.abs((await top()) - start) < 2) {
      await page.mouse.wheel(0, 400);
      await page.waitForTimeout(800);
    }
    const before = await top();
    expect(Math.abs(before - start), 'лента не прокрутилась колесом').toBeGreaterThan(50);

    api.finish();
    await expect(tape(page).locator('[data-chunk="pdf"]')).toHaveCount(1);
    await page.waitForTimeout(800);
    const after = await top();
    expect(Math.abs(after - before), 'лента сдвинулась к куску PDF').toBeLessThan(2);

    // tz-print §3 п.8: кусок остался в принтере и выходит, когда человек долистал до конца
    const piece = tape(page).locator('[data-chunk="pdf"]');
    for (let i = 0; i < 30; i += 1) {
      await wheel(page, 400);
      await page.waitForTimeout(100);
    }
    await settled(page);
    await expectAtSlot(page, piece);
  });
});
