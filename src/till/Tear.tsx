import { useCallback, useEffect, useRef } from 'react';
import { planTear, tearVariant, tornEdge, type TearBox } from './flight';
import './tear.css';

function still(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function px(value: number): string {
  return `${Math.round(value * 100) / 100}px`;
}

/** Копия ленты без id и data-chunk: летящий чек не путается с лентой ни в ссылках, ни в тестах. */
function copy(tape: HTMLElement): HTMLElement {
  const clone = tape.cloneNode(true) as HTMLElement;
  for (const node of [clone, ...clone.querySelectorAll<HTMLElement>('*')]) {
    node.removeAttribute('id');
    node.removeAttribute('data-chunk');
    node.removeAttribute('data-stay');
    if (node.tabIndex >= 0 || node.hasAttribute('href')) node.setAttribute('tabindex', '-1');
  }
  return clone;
}

interface Flight {
  readonly layer: HTMLElement;
  readonly timers: number[];
  readonly animations: Animation[];
  readonly area: Element | null;
}

function land(flight: Flight) {
  flight.timers.forEach((timer) => window.clearTimeout(timer));
  flight.animations.forEach((animation) => animation.cancel());
  flight.layer.remove();
  flight.area?.removeAttribute('data-tearing');
}

/**
 * Летящий чек: видимая часть ленты над щелью копируется в слой поверх страницы
 * (pointer-events: none — клавиши под ним нажимаются), лента сразу отрывается (cut),
 * копия рвётся и падает, исходный чек выходит из щели (refeed), пока она летит.
 * Слой с классами кассы — те же шрифты, размеры и zoom, что у ленты.
 */
function fly(cut: () => void, refeed: () => void, done: () => void): Flight | null {
  const area = document.querySelector<HTMLElement>('[data-feed]');
  const tape = area?.querySelector<HTMLElement>('.tape');
  const slot = document.querySelector<HTMLElement>('[data-slot]');
  if (!area || !tape || tape.offsetWidth === 0) return null;

  const view = area.getBoundingClientRect();
  const rect = tape.getBoundingClientRect();
  const top = Math.max(rect.top, view.top);
  const bottom = Math.min(rect.bottom, view.bottom);
  if (bottom - top < 1) return null;
  // масштаб кассы (zoom на 1024–1359): px экрана → px слоя
  const k = rect.width / tape.offsetWidth;

  const layer = document.createElement('div');
  layer.className = 'kassa app tear-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);

  const box: TearBox = {
    left: rect.left / k,
    top: top / k,
    width: rect.width / k,
    height: (bottom - top) / k,
    viewWidth: layer.clientWidth,
    viewHeight: layer.clientHeight,
  };
  const plan = planTear(tearVariant(), box);

  const torn = document.createElement('div');
  torn.className = 'tear-fly';
  torn.setAttribute('data-torn', '');
  Object.assign(torn.style, {
    left: px(box.left),
    top: px(box.top),
    width: px(box.width),
    height: px(box.height),
  });
  const styles = getComputedStyle(tape);
  const tooth = Number.parseFloat(styles.getPropertyValue('--tooth-width')) || box.width;
  const depth = Number.parseFloat(styles.getPropertyValue('--tooth-height')) || 0;
  const edge = document.createElement('div');
  edge.className = rect.top < top ? 'tear-edge cut' : 'tear-edge';
  edge.style.clipPath = tornEdge(box.width, box.height, tooth, depth);
  const paper = copy(tape);
  paper.classList.add('tear-paper');
  Object.assign(paper.style, { top: px((rect.top - top) / k), width: px(box.width) });
  edge.append(paper);
  torn.append(edge);
  layer.append(torn);

  const animations: Animation[] = [
    torn.animate(plan.fly, { duration: plan.total, easing: 'linear', fill: 'forwards' }),
  ];
  if (slot) {
    animations.push(slot.animate(plan.slot, { duration: plan.slotDuration, easing: 'linear' }));
  }
  for (const scrap of plan.scraps) {
    const bit = document.createElement('div');
    bit.className = 'tear-scrap';
    bit.setAttribute('data-scrap', '');
    Object.assign(bit.style, {
      left: px(scrap.left),
      top: px(scrap.top),
      width: px(scrap.size),
      height: px(scrap.size),
      clipPath: scrap.shape,
    });
    layer.append(bit);
    animations.push(
      bit.animate(scrap.keyframes, {
        duration: scrap.duration,
        delay: scrap.delay,
        easing: 'linear',
        fill: 'both',
      }),
    );
  }

  area.setAttribute('data-tearing', '');
  cut();
  return {
    layer,
    animations,
    area,
    timers: [window.setTimeout(refeed, plan.refeedAt), window.setTimeout(done, plan.total)],
  };
}

/**
 * «Оторвать чек» (docs/tz-print.md §4). Возвращает tear(cut, refeed): cut сбрасывает ленту,
 * очередь и сборку PDF сразу, refeed выпускает исходный чек из щели, пока оторванный летит.
 * Повторное нажатие во время отрыва ничего не делает. Без анимаций — сразу новый чек.
 */
export function useTear() {
  const flight = useRef<Flight | null>(null);

  useEffect(
    () => () => {
      if (flight.current) land(flight.current);
      flight.current = null;
    },
    [],
  );

  return useCallback((cut: () => void, refeed: () => void) => {
    if (flight.current) return;
    if (!still()) {
      const done = () => {
        if (flight.current) land(flight.current);
        flight.current = null;
      };
      flight.current = fly(cut, refeed, done);
      if (flight.current) return;
    }
    cut();
    refeed();
  }, []);
}
