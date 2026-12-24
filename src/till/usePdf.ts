import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchPdf, PdfError, startPdf, type Build } from '../api/pdf';
import type { Lang } from '../api/types';
import { tokens } from '../design';

/** Итог подготовки куска «PDF»: готовая сборка или отказ. */
export interface PdfResult {
  readonly build: Build | null;
  readonly failed: { readonly busy: boolean } | null;
}

/**
 * Сборка PDF: POST ставит задачу, дальше опрос статуса раз в pdfStep (tokens.json),
 * пока задача не done или failed. Пока идёт сборка, progress — последний ответ сервера
 * (null до первого ответа); шаги берутся из ответа как есть, без таймера.
 * Нажатие во время сборки ничего не запускает. Смена языка и cancel отменяют сборку.
 */
export function usePdf(apiUrl: string, lang: Lang, onResult: (result: PdfResult) => void) {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<Build | null>(null);
  const controller = useRef<AbortController | null>(null);
  const report = useRef(onResult);
  useEffect(() => {
    report.current = onResult;
  });

  const cancel = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
    setRunning(false);
    setProgress(null);
  }, []);

  const start = useCallback(() => {
    if (controller.current) return;
    const current = new AbortController();
    controller.current = current;
    const { signal } = current;
    setRunning(true);
    setProgress(null);

    const wait = () =>
      new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, tokens.timing.pdfStep);
        signal.addEventListener('abort', () => window.clearTimeout(timer));
      });

    const finish = (result: PdfResult) => {
      if (signal.aborted) return;
      controller.current = null;
      setRunning(false);
      setProgress(null);
      report.current(result);
    };

    void (async () => {
      let build: Build | null = null;
      try {
        build = await startPdf(apiUrl, lang, signal);
        if (!signal.aborted) setProgress(build);
        while (build.state === 'pending' || build.state === 'running') {
          await wait();
          if (signal.aborted) return;
          build = await fetchPdf(apiUrl, build.job_id, signal);
          if (!signal.aborted) setProgress(build);
        }
        finish({ build, failed: build.state === 'failed' ? { busy: false } : null });
      } catch (error) {
        const busy = error instanceof PdfError && error.status === 429;
        finish({ build, failed: { busy } });
      }
    })();
  }, [apiUrl, lang]);

  useEffect(() => cancel, [lang, cancel]);

  return { running, progress, start, cancel };
}
