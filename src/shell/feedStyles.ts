import type { FeedStyle } from './feeder';

/**
 * Варианты подачи для общего просмотра (docs/tz-print.md §5): ?feed=1|2|3.
 * Все выполняют §3 одинаково, отличаются характером рывков и видом щели (app.css, html[data-feed-variant]).
 */
export const FEED_STYLES: Readonly<Record<'1' | '2' | '3', FeedStyle>> = {
  // 1. Чековый термопринтер: частые рывки на строку, блоками по 3–5 с короткой паузой,
  // длинный кусок разгоняется; в конце бумагу на 2 px затягивает назад
  '1': {
    line: 20,
    tick: 30,
    accel: 0.93,
    fastest: 12,
    jitter: 0.3,
    burst: 4,
    pause: 90,
    sway: 0,
    recoil: 2,
    settle: 70,
    pull: 300,
    pullTick: 16,
  },
  // 2. Тяжёлый механизм: крупные рывки парами с паузой после каждой пары, бумагу чуть ведёт
  // вбок, щель вздрагивает на каждом рывке
  '2': {
    line: 22,
    tick: 26,
    accel: 0.92,
    fastest: 10,
    jitter: 0.35,
    burst: 2,
    pause: 45,
    sway: 0.6,
    recoil: 2,
    settle: 80,
    pull: 350,
    pullTick: 16,
  },
  // 3. Мотор: мелкие частые шаги почти слитно, разгон и короткие остановки между блоками,
  // отдача в 1 px; у щели глубокая тень, бумага уходит в темноту
  '3': {
    line: 7,
    tick: 22,
    accel: 0.97,
    fastest: 10,
    jitter: 0.15,
    burst: 14,
    pause: 120,
    sway: 0,
    recoil: 1,
    settle: 50,
    pull: 250,
    pullTick: 16,
  },
};

export type FeedVariant = keyof typeof FEED_STYLES;

export function feedVariant(): FeedVariant {
  const value = new URLSearchParams(window.location.search).get('feed');
  return value === '2' || value === '3' ? value : '1';
}
