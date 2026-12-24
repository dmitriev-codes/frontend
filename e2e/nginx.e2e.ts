import { expect, test } from '@playwright/test';

/**
 * §12 п.8, код ответа: проверяется против собранного образа (nginx.conf), а не vite preview,
 * который на любой адрес отвечает 200. В CI образ поднимается в задаче docker, адрес в NGINX_URL.
 */
const base = process.env.NGINX_URL;

test.describe('§12 п.8: коды ответа nginx', () => {
  test.skip(!base, 'NGINX_URL не задан: тест идёт только против образа');

  for (const path of ['/', '/experience', '/cv', '/contact']) {
    test(`${path} отвечает 200 и отдаёт сайт`, async ({ request }) => {
      const response = await request.get(`${base}${path}`, { headers: { Accept: 'text/html' } });
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('text/html');
      expect(await response.text()).toContain('<div id="root"');
    });
  }

  test('/resume переехал на /cv: 301 с тем же query', async ({ request }) => {
    const response = await request.get(`${base}/resume?lang=en`, { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    const location = new URL(response.headers()['location']!, base);
    expect(location.pathname + location.search).toBe('/cv?lang=en');
  });

  for (const path of ['/no-such-page', '/experience/1', '/about']) {
    test(`${path} отвечает 404 и отдаёт сайт с чеком «отказ»`, async ({ request }) => {
      const response = await request.get(`${base}${path}`, { headers: { Accept: 'text/html' } });
      expect(response.status()).toBe(404);
      expect(response.headers()['content-type']).toContain('text/html');
      expect(await response.text()).toContain('<div id="root"');
    });
  }
});
