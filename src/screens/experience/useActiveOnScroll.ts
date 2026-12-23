import { useCallback, useEffect, useState } from 'react';

/** Последний кусок, чей верх уже поднялся до линии чтения; до первого куска — первый. */
export function activeIndex(tops: readonly number[], line: number): number {
  let active = 0;
  tops.forEach((top, index) => {
    if (top <= line) active = index;
  });
  return active;
}

/** Линия чтения: треть высоты окна сверху. */
const READING_LINE = 1 / 3;

/**
 * Какое место работы сейчас на ленте при ручной прокрутке.
 * ids — id кусков ленты по порядку; scrollTo(index) — прокрутить к куску.
 */
export function useActiveOnScroll(ids: readonly string[]) {
  const [active, setActive] = useState(0);
  const key = ids.join(' ');

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const tops = key
        .split(' ')
        .map((id) => document.getElementById(id)?.getBoundingClientRect().top ?? Infinity);
      setActive(activeIndex(tops, window.innerHeight * READING_LINE));
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [key]);

  const scrollTo = useCallback(
    (index: number) => {
      const element = document.getElementById(key.split(' ')[index] ?? '');
      if (!element) return;
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      element.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      setActive(index);
    },
    [key],
  );

  return { active, scrollTo };
}
