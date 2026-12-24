import {
  test as base,
  expect,
  type BrowserContext,
  type Locator,
  type Page,
} from '@playwright/test';
import { content } from './content';

const STEPS = [
  'accepted',
  'cache_check',
  'queued',
  'worker_started',
  'data_loaded',
  'file_ready',
  'link_issued',
] as const;
const CACHED_STEPS = ['accepted', 'cache_check', 'link_issued'] as const;

/** Подписи шагов на ленте (src/shell/i18n.ts): по ним видно, что строки сборки попали на ленту. */
export const STEP_TEXT_RU = [
  'Запрос принят',
  'Файла в кэше нет',
  'Задача в очереди',
  'Воркер взял задачу',
  'Данные прочитаны',
  'PDF собран',
  'Файл отдан',
];

export const PDF_BYTES = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n',
);

/**
 * Подмена API. Сборка PDF:
 * - mode 'cached' — POST сразу отвечает done с тремя шагами (файл в кэше);
 * - mode 'build' — POST отвечает pending с первым шагом, опрос GET отдаёт столько шагов,
 *   сколько открыл тест через advance(); на седьмом шаге done. Так ответ сервера задержан,
 *   пока тест его не отпустит.
 */
export class Api {
  mode: 'cached' | 'build' = 'cached';
  /** Длинный кусок «Опыта» у первого места (e2e/support/content.ts). */
  long = false;
  posts = 0;
  /** Сколько шагов сборки уже «прошло» на сервере. */
  private open = 1;
  private jobs = 0;
  readonly requests: string[] = [];

  advance(to: number) {
    this.open = Math.min(Math.max(to, this.open), STEPS.length);
  }

  finish() {
    this.advance(STEPS.length);
  }

  private build(jobId: string, lang: string) {
    const cached = this.mode === 'cached';
    const keys = cached ? CACHED_STEPS : STEPS.slice(0, this.open);
    const done = cached || this.open === STEPS.length;
    return {
      job_id: jobId,
      state: done ? 'done' : 'running',
      cached,
      version: 7,
      lang,
      steps: keys.map((key) => ({ key, at: '2026-12-24T10:00:00Z' })),
      url: done ? `/api/resume/files/7/${lang}.pdf` : null,
      filename: done ? `resume-${lang}.pdf` : null,
      error: null,
    };
  }

  async install(context: BrowserContext) {
    await context.route(/\/api\//, async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname.replace(/^.*\/api/, '');
      const lang = url.searchParams.get('lang') ?? 'ru';
      this.requests.push(`${request.method()} ${path}${url.search}`);

      if (path === '/content') {
        return route.fulfill({ json: content(lang === 'en' ? 'en' : 'ru', this.long) });
      }
      if (path === '/resume/pdf' && request.method() === 'POST') {
        this.posts += 1;
        this.jobs += 1;
        if (this.mode === 'build') this.open = 1;
        return route.fulfill({ json: this.build(`job-${this.jobs}`, lang) });
      }
      const job = /^\/resume\/pdf\/(.+)$/.exec(path);
      if (job?.[1]) {
        return route.fulfill({ json: this.build(decodeURIComponent(job[1]), lang) });
      }
      if (path === '/resume.pdf' || path.startsWith('/resume/files/')) {
        return route.fulfill({
          body: PDF_BYTES,
          headers: { 'content-type': 'application/pdf', 'content-disposition': 'inline' },
        });
      }
      if (path === '/resume.json') {
        return route.fulfill({ json: content(lang === 'en' ? 'en' : 'ru').content });
      }
      return route.fulfill({ status: 404, json: { detail: 'not found' } });
    });
  }
}

/** Новые вкладки и скачивания за время теста. */
export class Watch {
  popups: Page[] = [];
  downloads = 0;

  constructor(context: BrowserContext, page: Page) {
    context.on('page', (popup) => this.popups.push(popup));
    page.on('download', () => (this.downloads += 1));
  }
}

export const test = base.extend<{ api: Api; watch: Watch }>({
  // подмена API нужна каждому тесту, даже если он сам к ней не обращается
  api: [
    async ({ context }, provide) => {
      const api = new Api();
      await api.install(context);
      await provide(api);
    },
    { auto: true },
  ],
  watch: async ({ context, page }, provide) => {
    await provide(new Watch(context, page));
  },
});

export { expect };

export type ChunkKind =
  'receipt' | 'refusal' | 'experience' | 'skills' | 'about' | 'pdf' | 'json' | 'contact';

export const KEYS = {
  experience: /^Опыт/,
  skills: /^Навыки/,
  about: /^Обо мне/,
  pdf: /^PDF/,
  json: /^JSON/,
  contact: /^Написать/,
} as const;

export type KeyName = keyof typeof KEYS;

export function tape(page: Page): Locator {
  return page.locator('#receipt');
}

export function chunks(page: Page): Locator {
  return tape(page).locator('[data-chunk]');
}

export function keyboard(page: Page): Locator {
  return page.getByRole('group', { name: /^(Клавиши|Keys)$/ });
}

export function key(page: Page, name: KeyName): Locator {
  return keyboard(page).getByRole('button', { name: KEYS[name] });
}

export function tearKey(page: Page): Locator {
  return page.getByRole('button', { name: /^Оторвать чек|^Tear off/ });
}

export function langKey(page: Page): Locator {
  return page.getByRole('button', { name: /^(Switch to English|Переключить на русский)$/ });
}

/** Порядок кусков на ленте. */
export async function chunkKinds(page: Page): Promise<string[]> {
  return chunks(page).evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute('data-chunk') ?? ''),
  );
}

/** Открыть адрес и дождаться исходного чека (или «отказа») на ленте. */
export async function open(page: Page, path = '/') {
  await page.goto(path);
  await expect(chunks(page).first()).toBeVisible();
}

/**
 * Помечает напечатанные куски, чтобы потом проверить, что это те же узлы:
 * перепечатанный кусок был бы новым элементом без метки.
 */
export async function markChunks(page: Page): Promise<number> {
  return chunks(page).evaluateAll((nodes) => {
    nodes.forEach((node, i) => ((node as HTMLElement & { e2eMark?: number }).e2eMark = i));
    return nodes.length;
  });
}

export async function marks(page: Page): Promise<(number | null)[]> {
  return chunks(page).evaluateAll((nodes) =>
    nodes.map((node) => (node as HTMLElement & { e2eMark?: number }).e2eMark ?? null),
  );
}

/**
 * Видно ли начало элемента: его верх в окне и точка у верхнего края не закрыта
 * другим элементом (например, закреплённой внизу клавиатурой).
 */
export async function startVisible(locator: Locator): Promise<boolean> {
  return locator.evaluate((el) => {
    const box = el.getBoundingClientRect();
    if (box.top < 0 || box.top >= window.innerHeight - 4) return false;
    const x = box.left + Math.min(12, box.width / 2);
    const y = box.top + 4;
    const hit = document.elementFromPoint(x, y);
    return hit !== null && el.contains(hit);
  });
}

/** Каждая клавиша целиком в окне и не закрыта. */
export async function keyboardVisible(page: Page): Promise<boolean> {
  return keyboard(page).evaluate((group) =>
    [...group.querySelectorAll('button')].every((button) => {
      const box = button.getBoundingClientRect();
      if (box.top < 0 || box.left < 0) return false;
      if (box.bottom > window.innerHeight || box.right > window.innerWidth) return false;
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return hit !== null && button.contains(hit);
    }),
  );
}

/** Узкий экран — схема телефона (§9: до 1023 px). */
export function isPhone(page: Page): boolean {
  return (page.viewportSize()?.width ?? 0) <= 1023;
}
