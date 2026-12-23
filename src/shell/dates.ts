import type { Lang } from '../api/types';

/** Месяц как число: год * 12 + (месяц - 1). Дата в формате ГГГГ-ММ-ДД. */
function monthIndex(isoDate: string): number {
  const [year, month] = isoDate.split('-').map(Number);
  return (year ?? 0) * 12 + (month ?? 1) - 1;
}

function currentMonthIndex(now: Date): number {
  return now.getFullYear() * 12 + now.getMonth();
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** ММ.ГГГГ */
export function formatMonth(isoDate: string): string {
  const [year, month] = isoDate.split('-');
  return `${month}.${year}`;
}

/** ДД.ММ.ГГГГ */
export function formatDay(date: Date): string {
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
}

/** ЧЧ:ММ */
export function formatTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** «01.2026 - н. в.»; nowLabel — подпись из словаря (date.now). */
export function formatPeriod(start: string, end: string | null, nowLabel: string): string {
  return `${formatMonth(start)} - ${end ? formatMonth(end) : nowLabel}`;
}

export interface Period {
  readonly start_date: string;
  readonly end_date: string | null;
}

/** Стаж одного места в месяцах, оба крайних месяца включены (09.2024 - 03.2026 = 19). */
export function periodMonths(period: Period, now: Date = new Date()): number {
  const end = period.end_date ? monthIndex(period.end_date) : currentMonthIndex(now);
  return Math.max(0, end - monthIndex(period.start_date) + 1);
}

/** Общий стаж: объединение периодов, пересечения считаются один раз. */
export function totalMonths(periods: readonly Period[], now: Date = new Date()): number {
  const ranges = periods
    .map((period) => [
      monthIndex(period.start_date),
      period.end_date ? monthIndex(period.end_date) : currentMonthIndex(now),
    ])
    .filter(([start, end]) => (end ?? 0) >= (start ?? 0))
    .sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0));

  let total = 0;
  let coveredUntil = -Infinity;
  for (const [start = 0, end = 0] of ranges) {
    const from = Math.max(start, coveredUntil + 1);
    if (end >= from) {
      total += end - from + 1;
      coveredUntil = end;
    }
  }
  return total;
}

function ruPlural(value: number, one: string, few: string, many: string): string {
  const mod10 = value % 10;
  const mod100 = value % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

/**
 * «5 лет 4 месяца» / «5 years 4 months»; short — «1 год 7 мес» / «1 yr 7 mo».
 */
export function formatDuration(months: number, lang: Lang, short = false): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts: string[] = [];

  if (lang === 'ru') {
    if (years) parts.push(`${years} ${ruPlural(years, 'год', 'года', 'лет')}`);
    if (rest || !years) {
      parts.push(`${rest} ${short ? 'мес' : ruPlural(rest, 'месяц', 'месяца', 'месяцев')}`);
    }
  } else {
    if (years) parts.push(`${years} ${short ? 'yr' : years === 1 ? 'year' : 'years'}`);
    if (rest || !years) parts.push(`${rest} ${short ? 'mo' : rest === 1 ? 'month' : 'months'}`);
  }
  return parts.join(' ');
}

const RU_MONTHS_GENITIVE = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

const EN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** «22 декабря 2026» / «22 December 2026» из ISO-даты или даты-времени. */
export function formatLongDate(iso: string, lang: Lang): string {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  const names = lang === 'ru' ? RU_MONTHS_GENITIVE : EN_MONTHS;
  return `${day} ${names[(month ?? 1) - 1]} ${year}`;
}
