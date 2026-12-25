import type { Locator, Page } from '@playwright/test';
import { expect, keyboard } from './fixtures';
import { settled } from './paper';

/**
 * Схема телефона (docs/tz-mobile.md разд. 3–7). Контракт с разметкой:
 * - [data-head] — шапка целиком («Резюме», ссылки, RU/EN; на боку и «Оторвать чек»);
 * - [data-board] — видимый прямоугольник табло; скрытое табло — нет в DOM или нулевой бокс;
 * - [data-feed] — область ленты, [data-slot] — щель (верхний край — линия щели);
 * - [data-panel] — нижняя панель: строка «Оторвать чек» и клавиши.
 */
export type Lang = 'ru' | 'en';

export const LANGS: readonly Lang[] = ['ru', 'en'];

export const LOCALE: Readonly<Record<Lang, string>> = { ru: 'ru-RU', en: 'en-US' };

/** Подписи клавиш в обоих языках (src/shell/i18n.ts). */
export const KEY_NAMES = {
  experience: { ru: /^Опыт/, en: /^Experience/ },
  skills: { ru: /^Навыки/, en: /^Skills/ },
  about: { ru: /^Обо мне/, en: /^About me/ },
  pdf: { ru: /^PDF/, en: /^PDF/ },
  json: { ru: /^JSON/, en: /^JSON/ },
  contact: { ru: /^Написать/, en: /^Contact/ },
} as const;

export type PhoneKey = keyof typeof KEY_NAMES;

export const ALL_KEYS: readonly PhoneKey[] = [
  'experience',
  'skills',
  'about',
  'pdf',
  'json',
  'contact',
];

/** Ник, имя и должность на исходном чеке (e2e/support/content.ts). */
export const IDENTITY: Readonly<Record<Lang, readonly string[]>> = {
  ru: ['tester', 'Тест Тестов', 'Python-разработчик'],
  en: ['tester', 'Test Person', 'Python developer'],
};

/** Ссылки шапки (разд. 4 п.2–3). */
export const HEAD_LINKS: Readonly<Record<Lang, readonly string[]>> = {
  ru: ['Резюме', 'GitHub', 'GitLab', 'LinkedIn', 'Telegram'],
  en: ['CV', 'GitHub', 'GitLab', 'LinkedIn', 'Telegram'],
};

export function head(page: Page): Locator {
  return page.locator('[data-head]');
}

export function board(page: Page): Locator {
  return page.locator('[data-board]');
}

export function panel(page: Page): Locator {
  return page.locator('[data-panel]');
}

export function phoneKey(page: Page, lang: Lang, name: PhoneKey): Locator {
  return keyboard(page).getByRole('button', { name: KEY_NAMES[name][lang] });
}

export interface Rect {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly width: number;
  readonly height: number;
}

/** Бокс элемента в координатах окна; null — элемента нет или он не показан. */
export async function rect(page: Page, selector: string): Promise<Rect | null> {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const style = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (style.visibility === 'hidden' || r.width < 1 || r.height < 1) return null;
    return {
      top: r.top,
      bottom: r.bottom,
      left: r.left,
      right: r.right,
      width: r.width,
      height: r.height,
    };
  }, selector);
}

export async function mustRect(page: Page, selector: string, what: string): Promise<Rect> {
  const r = await rect(page, selector);
  expect(r, `${what} (${selector}) не показан`).not.toBeNull();
  return r!;
}

export async function boxOf(locator: Locator): Promise<Rect> {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return {
      top: r.top,
      bottom: r.bottom,
      left: r.left,
      right: r.right,
      width: r.width,
      height: r.height,
    };
  });
}

/** Прямоугольники пересекаются больше чем на полпикселя по обеим осям. */
export function overlaps(a: Rect, b: Rect): boolean {
  return (
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5 &&
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5
  );
}

export async function expectInWindow(page: Page, r: Rect, what: string) {
  const { width, height } = page.viewportSize()!;
  expect(r.top, `${what}: выше окна`).toBeGreaterThanOrEqual(-0.5);
  expect(r.left, `${what}: левее окна`).toBeGreaterThanOrEqual(-0.5);
  expect(r.bottom, `${what}: ниже окна`).toBeLessThanOrEqual(height + 0.5);
  expect(r.right, `${what}: правее окна`).toBeLessThanOrEqual(width + 0.5);
}

/** Открыть сайт, дождаться шрифтов и остановки бумаги. */
export async function openPhone(page: Page, lang: Lang) {
  await page.goto('/');
  await expect(page.locator('#receipt [data-chunk]').first()).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await settled(page);
}

/**
 * Текст элемента показан целиком: одной строкой (если не wrap), не обрезан ни одним предком с overflow,
 * в пределах окна и не закрыт другим элементом.
 */
export async function textProblem(
  locator: Locator,
  { wrap = false }: { wrap?: boolean } = {},
): Promise<string | null> {
  return locator.evaluate((el, wrapAllowed) => {
    const name = (el.textContent ?? '').trim().replace(/\s+/g, ' ');
    const range = document.createRange();
    range.selectNodeContents(el);
    const parts = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
    if (!parts.length) return `«${name}»: текста не видно`;
    const tops = parts.map((r) => r.top);
    const bottoms = parts.map((r) => r.bottom);
    // перенос: строки текста не перекрываются по вертикали
    if (!wrapAllowed && Math.min(...bottoms) <= Math.max(...tops) + 0.5)
      return `«${name}»: перенесён на несколько строк`;
    const box = {
      top: Math.min(...tops),
      bottom: Math.max(...bottoms),
      left: Math.min(...parts.map((r) => r.left)),
      right: Math.max(...parts.map((r) => r.right)),
    };
    if (
      box.left < -0.5 ||
      box.top < -0.5 ||
      box.right > window.innerWidth + 0.5 ||
      box.bottom > window.innerHeight + 0.5
    )
      return `«${name}»: выходит за окно`;
    for (let node: Element | null = el; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.textOverflow === 'ellipsis' && node.scrollWidth > node.clientWidth + 0.5)
        return `«${name}»: сокращён многоточием`;
      const clipX = style.overflowX !== 'visible';
      const clipY = style.overflowY !== 'visible';
      if (!clipX && !clipY) continue;
      const r = node.getBoundingClientRect();
      if (clipX && (box.left < r.left - 0.5 || box.right > r.right + 0.5))
        return `«${name}»: обрезан по ширине`;
      if (clipY && (box.top < r.top - 0.5 || box.bottom > r.bottom + 0.5))
        return `«${name}»: обрезан по высоте`;
    }
    const hit = document.elementFromPoint((box.left + box.right) / 2, (box.top + box.bottom) / 2);
    if (!hit || !(el.contains(hit) || hit.contains(el)))
      return `«${name}»: закрыт другим элементом`;
    return null;
  }, wrap);
}

/**
 * Где в точках табло лежит бумага: для каждой точки сетки 3×3 внутри табло — закрыта ли она
 * куском ленты, который стоит над табло по слою.
 */
export async function boardCover(page: Page): Promise<boolean[]> {
  return page.evaluate(() => {
    const boardEl = document.querySelector('[data-board]')!;
    const b = boardEl.getBoundingClientRect();
    const feedRect = document.querySelector('[data-feed]')!.getBoundingClientRect();
    const pieces = [...document.querySelectorAll('#receipt [data-chunk]')];
    const result: boolean[] = [];
    for (const fy of [0.15, 0.5, 0.85]) {
      for (const fx of [0.15, 0.5, 0.85]) {
        const x = b.left + b.width * fx;
        const y = b.top + b.height * fy;
        const under = pieces.find((p) => {
          const r = p.getBoundingClientRect();
          return r.left <= x && x <= r.right && r.top <= y && y <= r.bottom;
        });
        // бумага видна только внутри области ленты
        const inFeed = feedRect.top <= y && y <= feedRect.bottom;
        if (!under || !inFeed) {
          result.push(false);
          continue;
        }
        // по слою: если табло вообще попадает в стопку под точкой, бумага должна быть выше
        const stack = document.elementsFromPoint(x, y);
        const paperAt = stack.findIndex((n) => under.contains(n) || n === under);
        const boardAt = stack.findIndex((n) => boardEl.contains(n));
        result.push(boardAt === -1 || (paperAt !== -1 && paperAt < boardAt));
      }
    }
    return result;
  });
}

/** Подождать, пока бокс элемента перестанет меняться (после прокрутки колесом). */
export async function steady(page: Page, selector: string) {
  let last = '';
  await expect
    .poll(
      async () => {
        await page.waitForTimeout(150);
        const now = JSON.stringify(await rect(page, selector));
        const same = now === last;
        last = now;
        return same;
      },
      { timeout: 10_000, message: `${selector} не остановился` },
    )
    .toBe(true);
}

const LANG_BUTTON = /^(Switch to English|Переключить на русский)$/;

/**
 * Единственный из кандидатов, чей центр лежит в прямоугольнике шапки. Ссылки шапки
 * по DOM могут стоять вне [data-head], а одноимённые ссылки бывают и на ленте («Telegram»).
 */
export async function inHead(page: Page, candidates: Locator, what: string): Promise<Locator> {
  const h = await mustRect(page, '[data-head]', 'шапка');
  const inside: number[] = [];
  const count = await candidates.count();
  for (let i = 0; i < count; i += 1) {
    const r = await boxOf(candidates.nth(i));
    const x = (r.left + r.right) / 2;
    const y = (r.top + r.bottom) / 2;
    if (r.width > 0 && x >= h.left && x <= h.right && y >= h.top && y <= h.bottom) inside.push(i);
  }
  expect(inside, `${what}: в шапке должна быть ровно одна`).toHaveLength(1);
  return candidates.nth(inside[0]!);
}

/** Ссылки шапки и RU/EN (разд. 4 п.2–3). */
export async function headTargets(page: Page, lang: Lang): Promise<[string, Locator][]> {
  const out: [string, Locator][] = [];
  for (const name of HEAD_LINKS[lang])
    out.push([name, await inHead(page, page.getByRole('link', { name, exact: true }), name)]);
  out.push(['RU/EN', await inHead(page, page.getByRole('button', { name: LANG_BUTTON }), 'RU/EN')]);
  return out;
}
