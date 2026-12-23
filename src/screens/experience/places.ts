/** На странице клавиш до восьми мест: девятое и дальше — на следующих, через «Дальше» и «Назад» (ТЗ 5.3). */
export const MAX_PLACE_KEYS = 8;

/** До четырёх мест клавиши стоят столбиком, от пяти — в две колонки. */
export type PlaceLayout = 'list' | 'columns';

export interface PlaceKeys<T> {
  /** Места на странице page. */
  readonly keys: readonly T[];
  /** Номер первого места страницы в общем списке. */
  readonly first: number;
  readonly pages: number;
  readonly layout: PlaceLayout;
}

export function placeKeys<T>(jobs: readonly T[], page = 0): PlaceKeys<T> {
  const first = page * MAX_PLACE_KEYS;
  return {
    keys: jobs.slice(first, first + MAX_PLACE_KEYS),
    first,
    pages: Math.max(1, Math.ceil(jobs.length / MAX_PLACE_KEYS)),
    layout: jobs.length > 4 ? 'columns' : 'list',
  };
}

export const pageOf = (index: number) => Math.floor(index / MAX_PLACE_KEYS);
