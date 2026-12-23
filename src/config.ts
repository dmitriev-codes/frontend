export interface AppConfig {
  readonly apiUrl: string;
  readonly siteUrl: string;
}

function normalizeUrl(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  if (!trimmed) {
    return fallback;
  }
  return trimmed.replace(/\/+$/, '');
}

export function getAppConfig(
  env: Record<string, string | boolean | undefined> = import.meta.env,
): AppConfig {
  const rawApiUrl = typeof env.VITE_API_URL === 'string' ? env.VITE_API_URL : undefined;
  const rawSiteUrl = typeof env.VITE_SITE_URL === 'string' ? env.VITE_SITE_URL : undefined;

  return {
    apiUrl: normalizeUrl(rawApiUrl, '/api'),
    siteUrl: normalizeUrl(rawSiteUrl, ''),
  };
}
