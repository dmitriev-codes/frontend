import type { Chunk } from './printer';

/** Что лежит на ленте при входе по адресу (tz-fix-keys §8). */
export interface Entry {
  /** Исходный чек: обычный или «отказ» на неизвестный адрес. */
  readonly base: 'receipt' | 'refusal';
  /** Куски, напечатанные сразу. */
  readonly chunks: readonly Chunk[];
  /** Кусок, к началу которого стоит лента. */
  readonly focus: number | null;
  /** Сколько мест работы уже напечатано: счётчик на «Опыте». */
  readonly place: number;
}

export function entryFor(path: string): Entry {
  switch (path) {
    case '/':
      return { base: 'receipt', chunks: [], focus: null, place: 0 };
    case '/experience':
      return {
        base: 'receipt',
        chunks: [{ id: 1, kind: 'experience', job: 0 }],
        focus: 1,
        place: 1,
      };
    case '/resume':
      return {
        base: 'receipt',
        chunks: [
          { id: 1, kind: 'about' },
          { id: 2, kind: 'skills' },
        ],
        focus: 1,
        place: 0,
      };
    case '/contact':
      return { base: 'receipt', chunks: [{ id: 1, kind: 'contact' }], focus: 1, place: 0 };
    default:
      return { base: 'refusal', chunks: [], focus: null, place: 0 };
  }
}
