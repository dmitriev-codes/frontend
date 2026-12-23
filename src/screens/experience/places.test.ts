import { describe, expect, it } from 'vitest';
import { pageOf, placeKeys } from './places';

const jobs = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

describe('placeKeys', () => {
  it('до четырёх мест ставит клавиши столбиком', () => {
    expect(placeKeys(jobs(1))).toEqual({ keys: [1], first: 0, pages: 1, layout: 'list' });
    expect(placeKeys(jobs(4)).keys).toEqual([1, 2, 3, 4]);
  });

  it('пятое место переводит клавиши в две колонки', () => {
    expect(placeKeys(jobs(5)).layout).toBe('columns');
    expect(placeKeys(jobs(8))).toMatchObject({ pages: 1 });
    expect(placeKeys(jobs(8)).keys).toHaveLength(8);
  });

  it('девятое место и дальше уходят на следующую страницу клавиш', () => {
    expect(placeKeys(jobs(11))).toMatchObject({ keys: jobs(8), pages: 2, layout: 'columns' });
    expect(placeKeys(jobs(11), 1)).toMatchObject({ keys: [9, 10, 11], first: 8 });
    expect(pageOf(7)).toBe(0);
    expect(pageOf(8)).toBe(1);
  });

  it('пустой список не ломается', () => {
    expect(placeKeys([])).toEqual({ keys: [], first: 0, pages: 1, layout: 'list' });
  });
});
