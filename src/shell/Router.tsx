import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { normalizePath, RouterContext } from './routerContext';

/** Адрес входа: экран один, нажатия клавиш адрес не меняют; nginx отдаёт index.html только на известные адреса. */
export function Router({ children }: { readonly children: ReactNode }) {
  const [path, setPath] = useState(() => normalizePath(window.location.pathname));

  useEffect(() => {
    const onPop = () => setPath(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const value = useMemo(() => ({ path }), [path]);
  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}
