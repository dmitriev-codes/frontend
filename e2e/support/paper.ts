import type { Locator, Page } from '@playwright/test';
import { expect } from './fixtures';

/**
 * Бумага и щель (docs/tz-print.md разд. 3, 8). Контракт с подачей и отрывом:
 * - [data-slot] — щель, линия щели — верхний край элемента;
 * - [data-feed] — область ленты: верх — верхний край области, низ — линия щели;
 * - data-feeding на [data-feed], пока бумага движется сама;
 * - [data-torn] — летящий оторванный чек, data-tearing на [data-feed] на время отрыва.
 */
export function slot(page: Page): Locator {
  return page.locator('[data-slot]');
}

export function feed(page: Page): Locator {
  return page.locator('[data-feed]');
}

export function torn(page: Page): Locator {
  return page.locator('[data-torn]');
}

export interface Box {
  readonly top: number;
  readonly bottom: number;
}

/** Линия щели и верх области ленты в координатах окна. */
export async function frame(page: Page): Promise<{ slot: number; top: number }> {
  return page.evaluate(() => {
    const slot = document.querySelector('[data-slot]')!.getBoundingClientRect();
    const feed = document.querySelector('[data-feed]')!.getBoundingClientRect();
    return { slot: slot.top, top: feed.top };
  });
}

export async function box(locator: Locator): Promise<Box> {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom };
  });
}

/** Первая и последняя строка куска (текстовые листья) в координатах окна. */
export async function lines(chunk: Locator): Promise<{ first: number; last: number }> {
  return chunk.evaluate((el) => {
    const leaves = [...el.querySelectorAll('*')].filter((node) =>
      [...node.childNodes].some(
        (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '',
      ),
    );
    const boxes = leaves.map((node) => node.getBoundingClientRect()).filter((r) => r.height > 0);
    return {
      first: Math.min(...boxes.map((r) => r.top)),
      last: Math.max(...boxes.map((r) => r.bottom)),
    };
  });
}

/** Кусок вышел целиком и его конец стоит у щели: последняя строка видна, ниже ничего нет. */
export async function expectAtSlot(page: Page, chunk: Locator) {
  const { slot: line } = await frame(page);
  const { last } = await lines(chunk);
  const end = (await box(chunk)).bottom;
  expect(last, 'последняя строка ушла под щель').toBeLessThanOrEqual(line + 1);
  expect(end, 'конец куска ушёл под щель').toBeLessThanOrEqual(line + 3);
  expect(end, 'конец куска не у щели').toBeGreaterThan(line - 4);
}

/** Длинный кусок вышел до верха области ленты: первая строка у верха, конец ещё в принтере. */
export async function expectAtTop(page: Page, chunk: Locator) {
  const { slot: line, top } = await frame(page);
  const { first } = await lines(chunk);
  expect(first, 'первая строка выше области ленты').toBeGreaterThanOrEqual(top - 1);
  expect(first, 'первая строка не у верха области ленты').toBeLessThan(top + 40);
  expect((await box(chunk)).bottom, 'конец длинного куска уже вышел').toBeGreaterThan(line + 1);
}

/** Кусок после подачи: короткий — конец у щели, выше области ленты — начало у её верха. */
export async function expectFed(page: Page, chunk: Locator) {
  const { slot: line, top } = await frame(page);
  const { top: start, bottom } = await box(chunk);
  if (bottom - start > line - top) await expectAtTop(page, chunk);
  else await expectAtSlot(page, chunk);
}

/**
 * Бумага стоит: ни подачи, ни отрыва. Подача начинается не сразу после нажатия,
 * поэтому бумага должна простоять без движения два замера подряд.
 */
export async function settled(page: Page, timeout = 10_000) {
  const moving = () =>
    feed(page).evaluate((el) => el.hasAttribute('data-feeding') || el.hasAttribute('data-tearing'));
  await expect
    .poll(
      async () => {
        if (await moving()) return true;
        await page.waitForTimeout(150);
        return moving();
      },
      { timeout, message: 'бумага не остановилась' },
    )
    .toBe(false);
}

/** Колесо над областью ленты: прокрутка рукой. */
export async function wheel(page: Page, dy: number) {
  const r = await feed(page).boundingBox();
  if (!r) throw new Error('нет области ленты');
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.wheel(0, dy);
}

/** Строка, показавшаяся не у щели или полупрозрачной, бумага под щелью, сдвиг щели. */
export interface Fault {
  readonly kind: 'appear' | 'jump' | 'fade' | 'below' | 'slot' | 'page';
  readonly text: string;
  readonly top: number;
  readonly slot: number;
}

interface PaperWatch {
  faults: Fault[];
  seen: number;
  frames: number;
  has: (el: Element) => boolean;
}

/**
 * Замер на каждом кадре (requestAnimationFrame), ставится до загрузки страницы:
 * - каждая строка ленты (текстовый лист внутри #receipt) в первый кадр, когда попала
 *   в область ленты, пришла из-под щели: в прошлом кадре она стояла ниже линии щели
 *   (а если её тогда ещё не было — стоит не выше щели на две высоты строки) и непрозрачна.
 *   Так строка не «проявляется» и не появляется готовым блоком выше щели. Пока бумагу
 *   подаёт принтер (data-feeding), в этот первый кадр строка ещё частью под щелью
 *   (низ не выше щели на 2 px): рывок подачи не перескакивает строку целиком.
 *   Прокрутка рукой этим не ограничена;
 * - ниже линии щели в колонке ленты нет бумаги (летящий оторванный чек не в #receipt);
 * - щель не двигается (кроме вздрагивания при отрыве);
 * - страницу не перебрасывает: окно не прокручивается, движется только бумага.
 * Строка, ушедшая за верх области и вернувшаяся прокруткой, новой не считается.
 */
export async function watchPaper(page: Page) {
  await page.addInitScript(() => {
    const seen = new WeakSet<Element>();
    /** Верх ещё не показавшейся строки в прошлом кадре. */
    const before = new WeakMap<Element, number>();
    const state: PaperWatch = { faults: [], seen: 0, frames: 0, has: (el) => seen.has(el) };
    (window as unknown as { __paper: PaperWatch }).__paper = state;
    let slotTop: number | null = null;
    let pageY = window.scrollY;

    const leaves = (root: Element) =>
      [...root.querySelectorAll('*')].filter((el) =>
        [...el.childNodes].some(
          (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '',
        ),
      );

    const opaque = (el: Element, root: Element) => {
      for (let node: Element | null = el; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (Number(style.opacity) < 0.99 || style.visibility === 'hidden') return false;
        if (node === root) break;
      }
      return true;
    };

    const tick = () => {
      state.frames += 1;
      if (window.scrollY !== pageY) {
        state.faults.push({ kind: 'page', text: '', top: pageY, slot: window.scrollY });
        pageY = window.scrollY;
      }
      const receipt = document.querySelector('#receipt');
      const slotEl = document.querySelector('[data-slot]');
      const feedEl = document.querySelector('[data-feed]');
      if (receipt && slotEl && feedEl) {
        const line = slotEl.getBoundingClientRect().top;
        const area = feedEl.getBoundingClientRect();
        const tearing = feedEl.hasAttribute('data-tearing');
        if (!tearing) {
          if (slotTop !== null && Math.abs(line - slotTop) > 1)
            state.faults.push({ kind: 'slot', text: '', top: slotTop, slot: line });
          slotTop = line;
        }

        for (const el of leaves(receipt)) {
          if (seen.has(el)) continue;
          const r = el.getBoundingClientRect();
          if (r.height === 0 || r.width === 0) continue;
          if (r.bottom <= area.top + 1 || r.top >= line - 1) {
            before.set(el, r.top);
            continue;
          }
          seen.add(el);
          state.seen += 1;
          const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 20;
          const text = (el.textContent ?? '').trim().slice(0, 40);
          const was = before.get(el);
          const fromSlot = was === undefined ? r.top >= line - 2 * lineHeight - 2 : was >= line - 1;
          // Принтер подаёт бумагу сам: в первый видимый кадр строка ещё частью под щелью,
          // целиком над щелью её не видно ни в одном кадре (разд. 8 п.2).
          const atSlot = !feedEl.hasAttribute('data-feeding') || r.bottom >= line - 2;
          if (!fromSlot) state.faults.push({ kind: 'appear', text, top: r.top, slot: line });
          else if (!atSlot) state.faults.push({ kind: 'jump', text, top: r.bottom, slot: line });
          else if (!opaque(el, receipt))
            state.faults.push({ kind: 'fade', text, top: r.top, slot: line });
        }

        const below = line + 4;
        if (below < window.innerHeight) {
          for (const f of [0.15, 0.5, 0.85]) {
            const hit = document.elementFromPoint(area.left + area.width * f, below);
            if (hit && receipt.contains(hit) && !hit.closest('[data-slot]')) {
              const text = (hit.textContent ?? '').trim().slice(0, 40);
              state.faults.push({ kind: 'below', text, top: below, slot: line });
              break;
            }
          }
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

export async function paperFaults(page: Page): Promise<Fault[]> {
  return page.evaluate(() => (window as unknown as { __paper?: PaperWatch }).__paper?.faults ?? []);
}

/** Замер работал, и ни разу текст не появился не из щели. */
export async function expectPaperClean(page: Page) {
  const state = await page.evaluate(() => {
    const paper = (window as unknown as { __paper?: PaperWatch }).__paper;
    return { frames: paper?.frames ?? 0, seen: paper?.seen ?? 0, faults: paper?.faults ?? [] };
  });
  expect(state.frames, 'замер кадров не работал').toBeGreaterThan(10);
  expect(state.seen, 'замер не увидел ни одной строки').toBeGreaterThan(0);
  expect(state.faults.slice(0, 5), `нарушений: ${state.faults.length}`).toEqual([]);
}

/** Строки куска, которые ни разу не побывали в области ленты (не вышли из щели). */
export async function lostLines(chunk: Locator): Promise<string[]> {
  return chunk.evaluate((el) => {
    const paper = (window as unknown as { __paper?: PaperWatch }).__paper;
    if (!paper) throw new Error('замер не поставлен: watchPaper до open');
    return [...el.querySelectorAll('*')]
      .filter((node) =>
        [...node.childNodes].some(
          (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '',
        ),
      )
      .filter((node) => node.getBoundingClientRect().height > 0 && !paper.has(node))
      .map((node) => (node.textContent ?? '').trim().slice(0, 40));
  });
}
