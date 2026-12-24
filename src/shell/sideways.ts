import { useSyncExternalStore } from 'react';

/** Телефон на боку (docs/tz-mobile.md §7): то же условие, что в till.css. */
const SIDEWAYS = '(max-width: 1023.98px) and (max-height: 479.98px)';

function query(): MediaQueryList | null {
  return typeof window.matchMedia === 'function' ? window.matchMedia(SIDEWAYS) : null;
}

function subscribe(change: () => void): () => void {
  const list = query();
  list?.addEventListener('change', change);
  return () => list?.removeEventListener('change', change);
}

/** Телефон лежит на боку: «Оторвать чек» стоит в шапке, а не над клавишами. */
export function useSideways(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => query()?.matches ?? false,
    () => false,
  );
}
