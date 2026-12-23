import { describe, expect, it } from 'vitest';
import {
  formatDay,
  formatDuration,
  formatLongDate,
  formatPeriod,
  formatTime,
  periodMonths,
  totalMonths,
} from './dates';

const now = new Date(2026, 2, 15);

describe('dates', () => {
  it('formats months, days and periods', () => {
    expect(formatPeriod('2024-09-01', '2026-03-31', 'н. в.')).toBe('09.2024 - 03.2026');
    expect(formatPeriod('2024-09-01', null, 'now')).toBe('09.2024 - now');
    expect(formatDay(new Date(2026, 0, 5, 9, 7))).toBe('05.01.2026');
    expect(formatTime(new Date(2026, 0, 5, 9, 7))).toBe('09:07');
    expect(formatLongDate('2026-12-22T10:00:00Z', 'ru')).toBe('22 декабря 2026');
    expect(formatLongDate('2026-12-22', 'en')).toBe('22 December 2026');
  });

  it('counts both edge months', () => {
    expect(periodMonths({ start_date: '2024-09-01', end_date: '2026-03-31' })).toBe(19);
    expect(periodMonths({ start_date: '2026-01-01', end_date: null }, now)).toBe(3);
  });

  it('counts overlapping periods once', () => {
    const periods = [
      { start_date: '2020-01-01', end_date: '2020-12-31' },
      { start_date: '2020-07-01', end_date: '2021-06-30' },
      { start_date: '2023-01-01', end_date: null },
    ];
    expect(totalMonths(periods, now)).toBe(18 + 39);
  });

  it('spells durations in both languages', () => {
    expect(formatDuration(64, 'ru')).toBe('5 лет 4 месяца');
    expect(formatDuration(12, 'ru')).toBe('1 год');
    expect(formatDuration(25, 'ru')).toBe('2 года 1 месяц');
    expect(formatDuration(0, 'ru')).toBe('0 месяцев');
    expect(formatDuration(19, 'ru', true)).toBe('1 год 7 мес');
    expect(formatDuration(64, 'en')).toBe('5 years 4 months');
    expect(formatDuration(13, 'en')).toBe('1 year 1 month');
    expect(formatDuration(19, 'en', true)).toBe('1 yr 7 mo');
  });
});
