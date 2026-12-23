import { describe, expect, it } from 'vitest';
import { parseAbout } from './about';

describe('parseAbout', () => {
  it('делит на абзацы и список, слова не меняет', () => {
    const about =
      'Первый абзац.\n\nЧто делаю:\n- проектирую архитектуру\n- пишу тесты (pytest)\n\nПоследний абзац.';
    expect(parseAbout(about)).toEqual([
      { kind: 'text', text: 'Первый абзац.' },
      {
        kind: 'list',
        title: 'Что делаю',
        items: ['проектирую архитектуру', 'пишу тесты (pytest)'],
      },
      { kind: 'text', text: 'Последний абзац.' },
    ]);
  });

  it('список без заголовка', () => {
    expect(parseAbout('- один\n- два')).toEqual([
      { kind: 'list', title: null, items: ['один', 'два'] },
    ]);
  });

  it('текст без разметки остаётся одним абзацем', () => {
    expect(parseAbout('Просто текст')).toEqual([{ kind: 'text', text: 'Просто текст' }]);
    expect(parseAbout('')).toEqual([]);
  });
});
