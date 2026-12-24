import { defineConfig } from '@playwright/test';

/**
 * Браузерные тесты по §12 docs/tz-fix-keys.md на ширинах 390, 1024 и 1440 px.
 * Сайт собирается и отдаётся vite preview, API подменяется в тестах (e2e/support/fixtures.ts).
 * Почему Playwright — docs/adr/0007-e2e-tests.md.
 */
const port = 4173;

const PHONES: readonly [string, number, number][] = [
  ['m320', 320, 568],
  ['m360', 360, 640],
  ['m375', 375, 667],
  ['m390', 390, 844],
  ['m412', 412, 915],
  ['t768', 768, 1024],
  ['l844', 844, 390],
];

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  // схема телефона (docs/tz-mobile.md разд. 9) идёт только на своих размерах
  testIgnore: ['**/mobile.e2e.ts', '**/phone-print.e2e.ts'],
  outputDir: 'node_modules/.playwright/results',
  fullyParallel: true,
  timeout: 60_000,
  // принтер печатает куски по одному: очередь из нескольких кусков дольше 5 с по умолчанию;
  // сроки из ТЗ (1,5 с) заданы в самих проверках
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [['list'], ['html', { outputFolder: 'node_modules/.playwright/report', open: 'never' }]]
    : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    browserName: 'chromium',
    locale: 'ru-RU',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'w390', use: { viewport: { width: 390, height: 844 } } },
    { name: 'w1024', use: { viewport: { width: 1024, height: 768 } } },
    { name: 'w1440', use: { viewport: { width: 1440, height: 900 } } },
    // docs/tz-mobile.md разд. 9: телефоны, планшет и телефон на боку
    ...PHONES.map(([name, width, height]) => ({
      name,
      testIgnore: [],
      // эти две проверки на телефоне идут из phone-print.e2e.ts: там шаг колеса по высоте
      // области ленты; остальное из print.e2e.ts и queue.e2e.ts идёт и здесь без правок
      grepInvert: [
        /tz-print §8 п\.4: длинный кусок .*первая строка у верха области/,
        /§12 п\.2 и п\.6: сборка PDF заново .*после прокрутки ленты готовый кусок PDF/,
      ],
      use: { viewport: { width, height } },
    })),
  ],
  // nginx.e2e.ts идёт против образа (NGINX_URL), свой сервер ему не нужен
  webServer: process.env.NGINX_URL
    ? undefined
    : {
        command: `npm run build && npx vite preview --port ${port} --strictPort`,
        url: `http://localhost:${port}`,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      },
});
