import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type Ref,
} from 'react';
import { tokens } from '../design';
import { Feeder, type FeedStyle } from './feeder';

/**
 * Чековый термопринтер (выбран голосованием, docs/adr/0008): рывки короче строки блоками по 4
 * с короткой паузой, длинный кусок разгоняется, в конце бумагу на 2 px затягивает назад.
 * Длительности — design/tokens/tokens.json (timing.feed*).
 */
const { timing } = tokens;
const STYLE: FeedStyle = {
  line: 14,
  tick: timing.feedTick,
  accel: 0.93,
  fastest: timing.feedFastest,
  jitter: 0.3,
  burst: 4,
  pause: timing.feedPause,
  recoil: 2,
  settle: timing.feedSettle,
  pull: timing.feedPull,
  pullTick: timing.feedPullTick,
  pullLine: 24,
  refeed: timing.feedRefeed,
  hand: timing.feedHandWindow,
  scrollSettle: timing.feedScrollSettle,
};

/** Что Till спрашивает у подачи. */
export interface FeedHandle {
  /** Человек листал ленту сам после момента at (performance.now()). */
  touchedSince(at: number): boolean;
}

function still(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** Табло под бумагой (tz-mobile §5 п.6, голосование Г2 — вариант 3): полоса растворения строк, px. */
const FADE = 36;

function px(style: CSSStyleDeclaration, name: string): number {
  return parseFloat(style.getPropertyValue(name));
}

/** Строки текста на табле [верх, низ], px от его верха, сверху вниз. */
function rows(board: HTMLElement): [number, number][] {
  const top = board.getBoundingClientRect().top;
  const range = document.createRange();
  const boxes: [number, number][] = [];
  for (const part of board.querySelectorAll('.home-line:not([hidden]) .display > *')) {
    range.selectNodeContents(part);
    for (const r of range.getClientRects()) if (r.height) boxes.push([r.top - top, r.bottom - top]);
  }
  boxes.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const box of boxes) {
    const last = merged[merged.length - 1];
    if (last && box[0] < last[1]) last[1] = Math.max(last[1], box[1]);
    else merged.push(box);
  }
  return merged;
}

/**
 * С какой высоты табло начинать растворение над краем бумаги edge (всё — px от верха табло).
 * Растворяется только строка, к которой подошла бумага: пока край в промежутке под строкой,
 * она гаснет снизу вверх по мере того, как край проходит промежуток (под последней строкой —
 * путь от входа, lead), а строки выше не тронуты.
 */
function fadeFrom(edge: number, lines: [number, number][], lead: number): number {
  let floor = edge;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const [top, bottom] = lines[i]!;
    if (top >= edge) continue;
    if (edge <= bottom) {
      floor = top;
      break;
    }
    const gap = Math.min(FADE, (lines[i + 1]?.[0] ?? lead) - bottom);
    const near = gap > 0 ? Math.min(1, Math.max(0, (bottom + gap - edge) / gap)) : 1;
    floor = bottom - (bottom - top) * near;
    break;
  }
  return Math.max(edge - FADE, floor);
}

/**
 * Телефон (docs/tz-mobile.md §5 п.5, §6 п.2): табло [data-board] лежит под лентой сверху области.
 * Если после него до щели остаётся меньше --feed-room, табло прячется (data-board-hidden на .app)
 * и лист начинается сразу под шапкой; иначе — под табло с отступом --feed-gap. Возвращает,
 * сколько оставить над листом. От 1024 px переменных нет: 0, табло не трогается.
 */
function placeBoard(area: HTMLElement, board: HTMLElement | null): number {
  const app = area.closest<HTMLElement>('.app');
  const style = getComputedStyle(area);
  const gap = px(style, '--feed-gap');
  if (!app || !board || Number.isNaN(gap)) {
    app?.removeAttribute('data-board-hidden');
    return 0;
  }
  const lead = board.offsetHeight + gap;
  const hidden = area.clientHeight - lead < (px(style, '--feed-room') || 0);
  app.toggleAttribute('data-board-hidden', hidden);
  return hidden ? 0 : lead;
}

/**
 * Область ленты над щелью ([data-feed]): бумага выходит из щели и уходит вверх.
 * onIdle — подача всего, что было на ленте, закончилась (или её остановила рука).
 */
export function Feed({
  children,
  onIdle,
  handle,
}: {
  readonly children: ReactNode;
  readonly onIdle?: () => void;
  readonly handle?: Ref<FeedHandle>;
}) {
  const area = useRef<HTMLDivElement>(null);
  const spacer = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const feeder = useRef<Feeder | null>(null);
  const lead = useRef(0);
  const board = useRef<HTMLElement | null>(null);
  const placing = useRef<(() => void) | null>(null);
  const idle = useRef(onIdle);
  useEffect(() => {
    idle.current = onIdle;
  });

  useLayoutEffect(() => {
    const node = area.current!;
    // табло меняет высоту со шрифтами, шириной и языком, область — с окном
    const observer =
      typeof ResizeObserver === 'function' ? new ResizeObserver(() => place()) : null;
    // строка табло сменилась (hidden у .home-line): у новой строки другой низ
    const rotation =
      typeof MutationObserver === 'function' ? new MutationObserver(() => cover()) : null;
    const place = () => {
      const found = node.closest('.app')?.querySelector<HTMLElement>('[data-board]') ?? null;
      if (found !== board.current) {
        if (board.current) observer?.unobserve(board.current);
        rotation?.disconnect();
        if (found) {
          observer?.observe(found);
          rotation?.observe(found, { subtree: true, attributeFilter: ['hidden'] });
        }
        board.current = found;
      }
      const next = placeBoard(node, found);
      if (next !== lead.current) {
        lead.current = next;
        feeder.current?.relead();
      }
      cover();
    };
    // где край бумаги по табло, px от его верха (--board-edge), и полоса растворения над краем
    // (--board-fade, fadeFrom)
    const cover = () => {
      const shown = board.current;
      if (!shown || !lead.current) return;
      const edge = paper.current!.offsetTop - node.scrollTop;
      const fade = edge - fadeFrom(edge, rows(shown), lead.current);
      shown.style.setProperty('--board-edge', `${Math.round(edge)}px`);
      shown.style.setProperty('--board-fade', `${Math.round(fade)}px`);
    };
    placing.current = place;
    place();
    observer?.observe(node);
    node.addEventListener('scroll', cover, { passive: true });
    void document.fonts?.ready.then(place);

    const current = new Feeder(node, spacer.current!, paper.current!, {
      style: STYLE,
      still: still(),
      onFeeding: (feeding) => node.toggleAttribute('data-feeding', feeding),
      onIdle: () => idle.current?.(),
      lead: () => lead.current,
    });
    feeder.current = current;
    current.scan();
    return () => {
      observer?.disconnect();
      rotation?.disconnect();
      node.removeEventListener('scroll', cover);
      placing.current = null;
      current.destroy();
      feeder.current = null;
      node.removeAttribute('data-feeding');
    };
  }, []);

  // каждый новый кусок на ленте встаёт в очередь подачи; табло могло смениться (язык, данные)
  useLayoutEffect(() => {
    placing.current?.();
    feeder.current?.scan();
  });

  useImperativeHandle(
    handle,
    () => ({ touchedSince: (at) => feeder.current?.touchedSince(at) ?? false }),
    [],
  );

  return (
    <div className="app-tape" data-feed ref={area}>
      <div className="feed-spacer" ref={spacer} aria-hidden="true" />
      <div className="feed-paper" ref={paper}>
        {children}
      </div>
    </div>
  );
}
