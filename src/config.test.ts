import { describe, expect, it } from 'vitest';
import { getAppConfig } from './config';

describe('getAppConfig', () => {
  it('uses safe defaults when env vars are missing', () => {
    expect(getAppConfig({})).toEqual({
      apiUrl: '/api',
      siteUrl: '',
    });
  });

  it('trims whitespace and trailing slashes from configured urls', () => {
    expect(
      getAppConfig({
        VITE_API_URL: '  https://api.example.test/v1/// ',
        VITE_SITE_URL: ' https://example.test/ ',
      }),
    ).toEqual({
      apiUrl: 'https://api.example.test/v1',
      siteUrl: 'https://example.test',
    });
  });
});
