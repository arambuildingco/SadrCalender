import { z } from 'zod';

/**
 * Date-only API fields are ISO Gregorian ("YYYY-MM-DD"). Jalali dates have
 * their own dedicated fields (e.g. `jalaliDate`) or are addressed by
 * `/calendar/month/:year/:month`. The year range check catches clients that
 * accidentally send a Jalali date like "1405-09-16" into a Gregorian field.
 */
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'قالب تاریخ باید YYYY-MM-DD باشد')
  .refine((value) => {
    const year = Number(value.slice(0, 4));
    return year >= 1900 && year <= 2200 && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
  }, 'تاریخ باید میلادی و معتبر باشد (مثلاً 2026-12-07)');

export const jalaliDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'قالب تاریخ شمسی باید YYYY-MM-DD باشد');

export const optionalIsoDate = isoDate.optional().nullable();
export const optionalJalaliDate = jalaliDate.optional().nullable();
