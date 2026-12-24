import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { fetchContent } from './client';
import { ContentContext, type ContentState } from './content';
import type { Lang } from './types';

interface Props {
  readonly apiUrl: string;
  readonly lang: Lang;
  readonly children: ReactNode;
}

export function ContentProvider({ apiUrl, lang, children }: Props) {
  const [state, setState] = useState<ContentState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    // при смене языка лента не сбрасывается: прежние данные стоят, пока не пришли новые
    setState((prev) => (prev.status === 'ready' ? prev : { status: 'loading' }));
    fetchContent(apiUrl, lang, controller.signal).then(
      (published) => setState(published ? { status: 'ready', published } : { status: 'empty' }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          status: 'error',
          error: error instanceof Error ? error : new Error(String(error)),
        });
      },
    );
    return () => controller.abort();
  }, [apiUrl, lang, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const value = useMemo(() => ({ state, retry }), [state, retry]);

  return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>;
}
