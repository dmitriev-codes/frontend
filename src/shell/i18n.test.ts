import { describe, expect, it } from 'vitest';
import { detectLang, dictionaries } from './i18n';

describe('i18n', () => {
  it('prefers the stored choice', () => {
    expect(detectLang('en', ['ru-RU'])).toBe('en');
    expect(detectLang('ru', ['en-US'])).toBe('ru');
  });

  it('falls back to the browser language', () => {
    expect(detectLang(null, ['ru-RU', 'en'])).toBe('ru');
    expect(detectLang('de', ['RU'])).toBe('ru');
    expect(detectLang(null, ['en-GB'])).toBe('en');
    expect(detectLang(null, ['de-DE'])).toBe('en');
    expect(detectLang(null, [])).toBe('ru');
    expect(detectLang(null, undefined)).toBe('ru');
  });

  it('has every label in both languages', () => {
    for (const value of [...Object.values(dictionaries.ru), ...Object.values(dictionaries.en)]) {
      expect(value.trim()).not.toBe('');
    }
    expect(Object.keys(dictionaries.en).sort()).toEqual(Object.keys(dictionaries.ru).sort());
  });
});
