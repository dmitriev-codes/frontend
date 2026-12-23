import { describe, expect, it } from 'vitest';
import { placeKeys } from './places';

const jobs = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

describe('placeKeys', () => {
  it('до четырёх мест ставит клавиши столбиком', () => {
    expect(placeKeys(jobs(1))).toEqual({ keys: [1], layout: 'list' });
    expect(placeKeys(jobs(4))).toEqual({ keys: [1, 2, 3, 4], layout: 'list' });
  });

  it('пятое место переводит клавиши в две колонки', () => {
    expect(placeKeys(jobs(5))).toEqual({ keys: [1, 2, 3, 4, 5], layout: 'columns' });
    expect(placeKeys(jobs(8)).keys).toHaveLength(8);
  });

  it('девятое место и дальше остаются без клавиши', () => {
    const result = placeKeys(jobs(11));
    expect(result.keys).toEqual(jobs(8));
    expect(result.layout).toBe('columns');
  });

  it('пустой список не ломается', () => {
    expect(placeKeys([])).toEqual({ keys: [], layout: 'list' });
  });
});
