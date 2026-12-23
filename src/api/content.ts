import { createContext, useContext } from 'react';
import type { ContentError } from './client';
import type { Published } from './types';

export type ContentState =
  | { readonly status: 'loading' }
  | { readonly status: 'empty' }
  | { readonly status: 'error'; readonly error: ContentError | Error }
  | { readonly status: 'ready'; readonly published: Published };

export interface ContentValue {
  readonly state: ContentState;
  readonly retry: () => void;
}

export const ContentContext = createContext<ContentValue | null>(null);

/** Опубликованное содержимое на текущем языке; состояния загрузки, пустоты и ошибки. */
export function useContent(): ContentValue {
  const value = useContext(ContentContext);
  if (!value) throw new Error('useContent вне ContentProvider');
  return value;
}
