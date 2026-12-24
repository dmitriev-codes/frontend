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
  const idle = useRef(onIdle);
  useEffect(() => {
    idle.current = onIdle;
  });

  useLayoutEffect(() => {
    const node = area.current!;
    const current = new Feeder(node, spacer.current!, paper.current!, {
      style: STYLE,
      still: still(),
      onFeeding: (feeding) => node.toggleAttribute('data-feeding', feeding),
      onIdle: () => idle.current?.(),
    });
    feeder.current = current;
    current.scan();
    return () => {
      current.destroy();
      feeder.current = null;
      node.removeAttribute('data-feeding');
    };
  }, []);

  // каждый новый кусок на ленте встаёт в очередь подачи
  useLayoutEffect(() => {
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
