/** Больше восьми мест клавиш не получают: девятое и дальше остаются только на ленте (ТЗ 5.3). */
export const MAX_PLACE_KEYS = 8;

/** До четырёх мест клавиши стоят столбиком, от пяти до восьми — в две колонки. */
export type PlaceLayout = 'list' | 'columns';

export interface PlaceKeys<T> {
  readonly keys: readonly T[];
  readonly layout: PlaceLayout;
}

export function placeKeys<T>(jobs: readonly T[]): PlaceKeys<T> {
  return {
    keys: jobs.slice(0, MAX_PLACE_KEYS),
    layout: jobs.length > 4 ? 'columns' : 'list',
  };
}
