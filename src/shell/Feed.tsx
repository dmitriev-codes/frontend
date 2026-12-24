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

function px(style: CSSStyleDeclaration, name: string): number {
  return parseFloat(style.getPropertyValue(name));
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
    const place = () => {
      const found = node.closest('.app')?.querySelector<HTMLElement>('[data-board]') ?? null;
      if (found !== board.current) {
        if (board.current) observer?.unobserve(board.current);
        if (found) observer?.observe(found);
        board.current = found;
      }
      const next = placeBoard(node, found);
      if (next !== lead.current) {
        lead.current = next;
        feeder.current?.relead();
      }
      cover();
    };
    // где край бумаги по табло: --board-edge — от верха табло, px; --board-cover — доля закрытого
    const cover = () => {
      const shown = board.current;
      if (!shown || !lead.current) return;
      const edge = paper.current!.offsetTop - node.scrollTop;
      shown.style.setProperty('--board-edge', `${Math.round(edge)}px`);
      shown.style.setProperty(
        '--board-fade',
        `${Math.round(Math.min(36, Math.max(0, lead.current - edge)))}px`,
      );
      shown.style.setProperty(
        '--board-cover',
        Math.min(1, Math.max(0, (lead.current - edge) / shown.offsetHeight)).toFixed(3),
      );
    };
    placing.current = place;
    place();
    observer?.observe(node);
    node.addEventListener('scroll', cover, { passive: true });
    // вид табло под бумагой на голосование (tz-mobile §5 п.6, §8): ?board=1|2|3
    const look = new URLSearchParams(window.location.search).get('board');
    if (look) node.closest('.app')?.setAttribute('data-board-look', look);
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
