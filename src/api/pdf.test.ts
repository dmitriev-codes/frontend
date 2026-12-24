import { describe, expect, it } from 'vitest';
import { fileHref, resumeJsonHref } from './pdf';

describe('fileHref', () => {
  it('путь от корня сайта, когда API на том же адресе', () => {
    expect(fileHref('/api', '/api/cv/files/3/ru.pdf', 'https://site.test/cv')).toBe(
      'https://site.test/api/cv/files/3/ru.pdf',
    );
  });

  it('путь от адреса API, когда он задан с хостом', () => {
    expect(fileHref('http://localhost:8000', '/cv/files/3/en.pdf', 'http://localhost:5173/')).toBe(
      'http://localhost:8000/cv/files/3/en.pdf',
    );
  });
});

it('resumeJsonHref', () => {
  expect(resumeJsonHref('/api', 'ru')).toBe('/api/cv.json?lang=ru');
});
