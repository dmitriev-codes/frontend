import type { Lang } from './types';

/** Шаги сборки в порядке, в котором их пишет backend (ADR 0009 в backend). */
export type StepKey =
  | 'accepted'
  | 'cache_check'
  | 'queued'
  | 'worker_started'
  | 'data_loaded'
  | 'file_ready'
  | 'link_issued';

export interface BuildStep {
  readonly key: StepKey;
  readonly at: string;
}

/** Ответ POST /resume/pdf и GET /resume/pdf/{job_id}. */
export interface Build {
  readonly job_id: string;
  readonly state: 'pending' | 'running' | 'done' | 'failed';
  readonly cached: boolean;
  readonly version: number;
  readonly lang: Lang;
  readonly steps: readonly BuildStep[];
  readonly url: string | null;
  readonly filename: string | null;
  readonly error: string | null;
}

/** Шагов всего: из кэша три, сборка заново семь. */
export function totalSteps(build: Build): number {
  return build.cached ? 3 : 7;
}

export class PdfError extends Error {
  constructor(
    readonly status: number | null,
    message: string,
  ) {
    super(message);
    this.name = 'PdfError';
  }
}

async function request(url: string, init: RequestInit): Promise<Build> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, headers: { Accept: 'application/json' } });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new PdfError(null, 'network');
  }
  if (!response.ok) throw new PdfError(response.status, `HTTP ${response.status}`);
  return (await response.json()) as Build;
}

/** Ставит сборку; если файл уже в кэше, ответ сразу done с тремя шагами. */
export function startPdf(apiUrl: string, lang: Lang, signal?: AbortSignal): Promise<Build> {
  return request(`${apiUrl}/resume/pdf?lang=${lang}`, { method: 'POST', signal });
}

export function fetchPdf(apiUrl: string, jobId: string, signal?: AbortSignal): Promise<Build> {
  return request(`${apiUrl}/resume/pdf/${encodeURIComponent(jobId)}`, { signal });
}

/**
 * Ссылка на файл приходит путём от корня сайта API («/api/resume/files/…»).
 * Если API на другом адресе (VITE_API_URL с хостом), путь берётся от его origin.
 */
export function fileHref(apiUrl: string, url: string, base = window.location.href): string {
  return new URL(url, new URL(apiUrl, base)).href;
}

export function resumeJsonHref(apiUrl: string, lang: Lang): string {
  return `${apiUrl}/resume.json?lang=${lang}`;
}
