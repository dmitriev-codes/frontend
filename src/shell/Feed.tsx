import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type Ref,
} from 'react';
import { Feeder, type FeedStyle } from './feeder';

/** Что Till спрашивает у подачи. */
export interface FeedHandle {
  /** Человек листал ленту сам после момента at (performance.now()). */
  touchedSince(at: number): boolean;
}

/** Подача по умолчанию; варианты — ?feed= (src/shell/feedStyles.ts). */
const STYLE: FeedStyle = {
  line: 22,
  tick: 38,
  jitter: 0.25,
  burst: 4,
  pause: 70,
  recoil: 2,
  settle: 60,
  pull: 300,
  pullTick: 16,
};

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
