import { useEffect, useState, type ReactNode } from 'react';
import type { BoardLine } from '../api/types';
import { tokens } from '../design';
import { Display, Status } from '../shell/parts';

function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/**
 * Табло: все строки board по кругу раз в tokens.timing.rotate, под строкой компания и годы.
 * Под курсором смена стоит, при prefers-reduced-motion стоит первая строка.
 * Под табло строка: счётчик «1/6» слева, tear справа.
 */
export function Board({
  lines,
  tear,
}: {
  readonly lines: readonly BoardLine[];
  readonly tear: ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = lines.length;

  useEffect(() => {
    if (paused || count < 2 || reducedMotion()) return;
    const timer = window.setInterval(
      () => setIndex((value) => (value + 1) % count),
      tokens.timing.rotate,
    );
    return () => window.clearInterval(timer);
  }, [paused, count]);

  const current = count ? index % count : 0;

  return (
    <>
      <div
        className="app-display home-board"
        data-board
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        {/* все строки в одной клетке, видна текущая: высота табло — по самой высокой, смена строки ничего не двигает */}
        <div className="home-lines">
          {lines.map((line, number) => (
            <div key={number} hidden={number !== current} className="home-line">
              <Display text={line.text} source={line.source} />
            </div>
          ))}
        </div>
      </div>
      <div className="app-status">
        <Status left={count ? `${current + 1}/${count}` : '\u00a0'} right={tear} />
      </div>
    </>
  );
}
