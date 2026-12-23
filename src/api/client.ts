import type { Lang, Published } from './types';

export class ContentError extends Error {
  constructor(
    readonly status: number | null,
    message: string,
  ) {
    super(message);
    this.name = 'ContentError';
  }
}

/** null — содержимое ещё не опубликовано (API отвечает 404). */
export async function fetchContent(
  apiUrl: string,
  lang: Lang,
  signal?: AbortSignal,
): Promise<Published | null> {
  let response: Response;
  try {
    response = await fetch(`${apiUrl}/content?lang=${lang}`, {
      headers: { Accept: 'application/json' },
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ContentError(null, 'network');
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new ContentError(response.status, `HTTP ${response.status}`);

  const body = (await response.json()) as Omit<Published, 'lang'> & { lang?: Lang };
  return { ...body, lang: body.lang ?? 'ru' };
}
