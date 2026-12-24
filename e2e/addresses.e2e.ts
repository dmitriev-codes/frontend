import { company } from './support/content';
import {
  chunkKinds,
  chunks,
  expect,
  key,
  open,
  startVisible,
  tape,
  test,
} from './support/fixtures';

/** Заголовки вкладок как до исправлений (src/shell/Shell.tsx, словарь RU). */
const NAME = 'Тест Тестов';

test.describe('§12 п.8: старые адреса', () => {
  test('/ — исходный чек', async ({ page }) => {
    await open(page, '/');
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt']);
    await expect(page).toHaveTitle(NAME);
    await expect(key(page, 'experience')).toHaveAccessibleName(/0\/4/);
  });

  test('/experience — исходный чек и первое место, лента на его начале, «1/4»', async ({
    page,
  }) => {
    await open(page, '/experience');
    const places = tape(page).locator('[data-chunk="experience"]');
    await expect(places).toHaveCount(1);
    await expect(places).toContainText(company(0));
    const kinds = await chunkKinds(page);
    expect(kinds[0]).toBe('receipt');
    expect(kinds.filter((kind) => kind !== 'experience-title')).toEqual(['receipt', 'experience']);
    await expect(key(page, 'experience')).toHaveAccessibleName(/1\/4/);
    await expect.poll(() => startVisible(places)).toBe(true);
    await expect(page).toHaveTitle(`Опыт — ${NAME}`);
    expect(new URL(page.url()).pathname).toBe('/experience');

    // следующее нажатие печатает второе место
    await key(page, 'experience').click();
    await expect(places).toHaveCount(2);
    await expect(places.last()).toContainText(company(1));
  });

  test('/resume — «Обо мне» и «Навыки», лента на «Обо мне», сборка не запускается', async ({
    page,
    api,
  }) => {
    await open(page, '/resume');
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt', 'about', 'skills']);
    await expect.poll(() => startVisible(tape(page).locator('[data-chunk="about"]'))).toBe(true);
    await page.waitForTimeout(1000);
    expect(api.posts, 'сборка PDF запустилась сама').toBe(0);
    await expect(key(page, 'pdf')).not.toHaveAttribute('aria-busy', 'true');
    await expect(page).toHaveTitle(`Резюме — ${NAME}`);
  });

  test('/contact — исходный чек и «Написать», лента на его начале', async ({ page }) => {
    await open(page, '/contact');
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt', 'contact']);
    await expect.poll(() => startVisible(tape(page).locator('[data-chunk="contact"]'))).toBe(true);
    await expect(page).toHaveTitle(`Написать — ${NAME}`);
  });

  test('любой другой — чек «отказ» вместо исходного, клавиатура работает', async ({ page }) => {
    await open(page, '/no-such-page');
    await expect.poll(() => chunkKinds(page)).toEqual(['refusal']);
    await expect(page).toHaveTitle(`Страница не найдена — ${NAME}`);
    await key(page, 'skills').click();
    await expect.poll(() => chunkKinds(page)).toEqual(['refusal', 'skills']);
    expect(new URL(page.url()).pathname).toBe('/no-such-page');
    await expect(chunks(page)).toHaveCount(2);
  });
});
