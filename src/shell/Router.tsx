import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { normalizePath, RouterContext } from './routerContext';

/** Маршруты на History API: у каждого раздела свой адрес, прямые ссылки отдаёт nginx (try_files → index.html). */
export function Router({ children }: { readonly children: ReactNode }) {
  const [path, setPath] = useState(() => normalizePath(window.location.pathname));

  useEffect(() => {
    const onPop = () => setPath(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string) => {
    const next = normalizePath(to);
    if (next !== normalizePath(window.location.pathname)) {
      window.history.pushState(null, '', next);
    }
    setPath(next);
    window.scrollTo(0, 0);
    // фокус не теряется на body: следующий Tab идёт по новому экрану
    window.requestAnimationFrame(() =>
      document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true }),
    );
  }, []);

  const value = useMemo(() => ({ path, navigate }), [path, navigate]);
  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}
