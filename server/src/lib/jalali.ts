import jalaali from 'jalaali-js';

export const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

export const JALALI_WEEKDAYS = [
  'شنبه',
  'یک‌شنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنج‌شنبه',
  'جمعه',
];

const TEHRAN_TZ = 'Asia/Tehran';

const pad = (value: number) => String(value).padStart(2, '0');

export interface JalaliParts {
  jy: number;
  jm: number;
  jd: number;
}

/** Gregorian calendar date (year/month/day) as observed in Tehran right now. */
export function todayInTehran(): { gy: number; gm: number; gd: number } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: TEHRAN_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const [gy, gm, gd] = formatter.format(new Date()).split('-').map(Number);
  return { gy, gm, gd };
}

export function todayJalali(): JalaliParts {
  const { gy, gm, gd } = todayInTehran();
  return jalaali.toJalaali(gy, gm, gd);
}

export function gregorianToJalali(date: Date): JalaliParts {
  return jalaali.toJalaali(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function jalaliToGregorian(jy: number, jm: number, jd: number): Date {
  const { gy, gm, gd } = jalaali.toGregorian(jy, jm, jd);
  return new Date(Date.UTC(gy, gm - 1, gd));
}

export function toJalaliString(date: Date): string {
  const { jy, jm, jd } = gregorianToJalali(date);
  return `${jy}-${pad(jm)}-${pad(jd)}`;
}

export function parseJalali(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error(`تاریخ شمسی نامعتبر است: ${value}`);
  const jy = Number(match[1]);
  const jm = Number(match[2]);
  const jd = Number(match[3]);
  if (!jalaali.isValidJalaaliDate(jy, jm, jd)) {
    throw new Error(`تاریخ شمسی نامعتبر است: ${value}`);
  }
  return jalaliToGregorian(jy, jm, jd);
}

/** Normalises an ISO date or datetime string to UTC midnight. */
export function parseDateOnly(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error(`تاریخ نامعتبر است: ${value}`);
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) throw new Error(`تاریخ نامعتبر است: ${value}`);
  return date;
}

export function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function jalaliMonthLength(jy: number, jm: number): number {
  return jalaali.jalaaliMonthLength(jy, jm);
}

/** 0 = Saturday ... 6 = Friday */
export function jalaliWeekday(date: Date): number {
  return (date.getUTCDay() + 1) % 7;
}

export function formatJalaliLong(date: Date): string {
  const { jy, jm, jd } = gregorianToJalali(date);
  return `${JALALI_WEEKDAYS[jalaliWeekday(date)]} ${jd} ${JALALI_MONTHS[jm - 1]} ${jy}`;
}

export function jalaliMonthRange(jy: number, jm: number) {
  const start = jalaliToGregorian(jy, jm, 1);
  const end = jalaliToGregorian(jy, jm, jalaliMonthLength(jy, jm));
  return { start, end };
}

export function monthKey(jy: number, jm: number): string {
  return `${jy}-${pad(jm)}`;
}
