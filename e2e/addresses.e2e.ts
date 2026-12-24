import { company } from './support/content';
import { chunkKinds, chunks, expect, key, open, tape, test } from './support/fixtures';
import { expectFed, expectPaperClean, settled, watchPaper } from './support/paper';

/** Заголовки вкладок как до исправлений (src/shell/Shell.tsx, словарь RU). */
const NAME = 'Тест Тестов';

test.describe('§12 п.8: старые адреса', () => {
  test('/ — исходный чек', async ({ page }) => {
    await open(page, '/');
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt']);
    await expect(page).toHaveTitle(NAME);
    await expect(key(page, 'experience')).toHaveAccessibleName(/0\/4/);
  });

  // лента на начале куска (п.3 §12 tz-fix-keys) заменена tz-print §3 п.10:
  // исходный чек и кусок выходят из щели по очереди, как после нажатия клавиши
  test('/experience — исходный чек и первое место выходят из щели, «1/4»', async ({ page }) => {
    await watchPaper(page);
    await open(page, '/experience');
    const places = tape(page).locator('[data-chunk="experience"]');
    await expect(places).toHaveCount(1);
    await expect(places).toContainText(company(0));
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt', 'experience']);
    await expect(key(page, 'experience')).toHaveAccessibleName(/1\/4/);
    await settled(page);
    await expectFed(page, places);
    await expectPaperClean(page);
    await expect(page).toHaveTitle(`Опыт — ${NAME}`);
    expect(new URL(page.url()).pathname).toBe('/experience');

    // следующее нажатие печатает второе место
    await key(page, 'experience').click();
    await expect(places).toHaveCount(2);
    await expect(places.last()).toContainText(company(1));
  });

  test('/resume — «Обо мне» и «Навыки» выходят из щели, сборка не запускается', async ({
    page,
    api,
  }) => {
    await watchPaper(page);
    await open(page, '/resume');
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt', 'about', 'skills']);
    await settled(page);
    await expectFed(page, tape(page).locator('[data-chunk="skills"]'));
    await expectPaperClean(page);
    await page.waitForTimeout(1000);
    expect(api.posts, 'сборка PDF запустилась сама').toBe(0);
    await expect(key(page, 'pdf')).not.toHaveAttribute('aria-busy', 'true');
    await expect(page).toHaveTitle(`Резюме — ${NAME}`);
  });

  test('/contact — исходный чек и «Написать» выходят из щели', async ({ page }) => {
    await watchPaper(page);
    await open(page, '/contact');
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt', 'contact']);
    await settled(page);
    await expectFed(page, tape(page).locator('[data-chunk="contact"]'));
    await expectPaperClean(page);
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
