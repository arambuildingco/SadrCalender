import { isValidJalaaliDate, jalaaliMonthLength, toGregorian, toJalaali } from 'jalaali-js';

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

export const JALALI_WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function toFa(value: string | number): string {
  return String(value).replace(/[0-9]/g, (digit) => PERSIAN_DIGITS[Number(digit)]);
}

export function toEn(value: string): string {
  return value.replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)));
}

const pad = (value: number) => String(value).padStart(2, '0');

export interface JalaliParts {
  jy: number;
  jm: number;
  jd: number;
}

/** Interprets the calendar day of an ISO timestamp (stored as UTC midnight). */
export function jalaliParts(value: string): JalaliParts {
  const date = new Date(value);
  return toJalaali(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function jalaliKey(value: string): string {
  const { jy, jm, jd } = jalaliParts(value);
  return `${jy}-${pad(jm)}-${pad(jd)}`;
}

export function formatJalali(value?: string | null): string {
  if (!value) return '—';
  const { jy, jm, jd } = jalaliParts(value);
  return toFa(`${jd} ${JALALI_MONTHS[jm - 1]} ${jy}`);
}

export function formatJalaliShort(value?: string | null): string {
  if (!value) return '—';
  const { jy, jm, jd } = jalaliParts(value);
  return toFa(`${jy}/${pad(jm)}/${pad(jd)}`);
}

export function formatJalaliLong(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  const { jy, jm, jd } = jalaliParts(value);
  const weekday = JALALI_WEEKDAYS[(date.getUTCDay() + 1) % 7];
  return `${weekday} ${toFa(jd)} ${JALALI_MONTHS[jm - 1]} ${toFa(jy)}`;
}

export function todayJalali(): JalaliParts {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const [gy, gm, gd] = formatter.format(new Date()).split('-').map(Number);
  return toJalaali(gy, gm, gd);
}

export function todayJalaliKey(): string {
  const { jy, jm, jd } = todayJalali();
  return `${jy}-${pad(jm)}-${pad(jd)}`;
}

export function daysInJalaliMonth(jy: number, jm: number): number {
  return jalaaliMonthLength(jy, jm);
}

/** 0 = Saturday ... 6 = Friday */
export function weekdayOfIso(dateIso: string): number {
  return (new Date(`${dateIso.slice(0, 10)}T00:00:00.000Z`).getUTCDay() + 1) % 7;
}

/** Converts a Jalali day to the ISO calendar day the API expects. */
export function jalaliToIso(jy: number, jm: number, jd: number): string {
  const { gy, gm, gd } = toGregorian(jy, jm, jd);
  return `${gy}-${pad(gm)}-${pad(gd)}`;
}

export function isoToJalaliInput(value?: string | null): string {
  if (!value) return '';
  const { jy, jm, jd } = jalaliParts(value);
  return `${jy}-${pad(jm)}-${pad(jd)}`;
}

/** Parses an ASCII "1405-09-16" input into an ISO calendar day. */
export function parseJalaliInput(value: string): string | null {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(toEn(value.trim()));
  if (!match) return null;
  const jy = Number(match[1]);
  const jm = Number(match[2]);
  const jd = Number(match[3]);
  if (!isValidJalaaliDate(jy, jm, jd)) return null;
  return jalaliToIso(jy, jm, jd);
}

export function addJalaliMonths(jy: number, jm: number, offset: number): { jy: number; jm: number } {
  const total = jy * 12 + (jm - 1) + offset;
  return { jy: Math.floor(total / 12), jm: (total % 12) + 1 };
}

export function isoDay(value?: string | null): string {
  return value ? value.slice(0, 10) : '';
}
