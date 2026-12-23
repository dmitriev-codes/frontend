import { createContext, useContext } from 'react';

export interface RouterValue {
  /** Путь без завершающего «/» (кроме корня). */
  readonly path: string;
  readonly navigate: (to: string) => void;
}

export const RouterContext = createContext<RouterValue | null>(null);

export function useRouter(): RouterValue {
  const value = useContext(RouterContext);
  if (!value) throw new Error('useRouter вне Router');
  return value;
}

export function normalizePath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}
