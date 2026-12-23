import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchPdf, PdfError, startPdf, type Build } from '../../api/pdf';
import type { Lang } from '../../api/types';
import { tokens } from '../../design';

export type PdfState =
  | { readonly kind: 'idle' }
  /** previous — прошлая сборка: стоит на чеке, пока не пришёл ответ на новую, чтобы чек не схлопывался. */
  | { readonly kind: 'build'; readonly build: Build | null; readonly previous?: Build | null }
  | { readonly kind: 'failed'; readonly build: Build | null; readonly busy: boolean };

const IDLE: PdfState = { kind: 'idle' };

/**
 * Сборка PDF: POST ставит задачу, дальше опрос статуса раз в pdfStep (tokens.json),
 * пока задача не done или failed. Шаги берутся из ответа как есть, без таймера.
 */
export function usePdfBuild(apiUrl: string, lang: Lang) {
  const [state, setState] = useState<PdfState>(IDLE);
  const controller = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
  }, []);

  const reset = useCallback(() => {
    stop();
    setState(IDLE);
  }, [stop]);

  const start = useCallback(() => {
    stop();
    const current = new AbortController();
    controller.current = current;
    const { signal } = current;
    setState((prev) => ({
      kind: 'build',
      build: null,
      previous:
        prev.kind === 'idle'
          ? null
          : (prev.build ?? (prev.kind === 'build' ? prev.previous : null)),
    }));

    const wait = () =>
      new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, tokens.timing.pdfStep);
        signal.addEventListener('abort', () => window.clearTimeout(timer));
      });

    void (async () => {
      let build: Build | null = null;
      try {
        build = await startPdf(apiUrl, lang, signal);
        setState({ kind: 'build', build });
        while (build.state === 'pending' || build.state === 'running') {
          await wait();
          if (signal.aborted) return;
          build = await fetchPdf(apiUrl, build.job_id, signal);
          setState({ kind: 'build', build });
        }
        if (build.state === 'failed') setState({ kind: 'failed', build, busy: false });
      } catch (error) {
        if (signal.aborted) return;
        const busy = error instanceof PdfError && error.status === 429;
        setState({ kind: 'failed', build, busy });
      }
    })();
  }, [apiUrl, lang, stop]);

  useEffect(() => reset, [lang, reset]);

  return { state, start, reset };
}
