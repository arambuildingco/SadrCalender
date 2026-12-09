import { z } from 'zod';
import { isoDate } from '../../lib/dateSchemas';

export const monthParams = z.object({
  year: z.coerce.number().int().min(1300).max(1500),
  month: z.coerce.number().int().min(1).max(12),
});

export const monthQuery = z.object({
  refresh: z.enum(['true', 'false']).optional(),
});

export const holidaysQuery = z.object({
  year: z.coerce.number().int().min(1300).max(1500),
  month: z.coerce.number().int().min(1).max(12),
});

export const syncSchema = z.object({
  year: z.coerce.number().int().min(1300).max(1500),
  month: z.coerce.number().int().min(1).max(12),
});

const eventDate = z
  .string()
  .min(4)
  .max(40)
  .refine((value) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const year = Number(value.slice(0, 4));
      return year >= 1900 && year <= 2200 && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
    }
    return !Number.isNaN(Date.parse(value));
  }, 'تاریخ رویداد باید میلادی و معتبر باشد (مثلاً 2026-12-07 یا ISO کامل)');

const optionalIso = eventDate.optional().nullable();

export const createEventSchema = z.object({
  title: z.string().trim().min(2, 'عنوان رویداد را وارد کنید').max(200),
  description: z.string().trim().max(5000).optional().nullable(),
  startDate: eventDate,
  endDate: optionalIso,
  allDay: z.boolean().optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'رنگ باید در قالب #RRGGBB باشد')
    .optional()
    .nullable(),
  visibility: z.enum(['PRIVATE', 'PROJECT', 'ORGANIZATION']).optional(),
  projectId: z.string().optional().nullable(),
});

export const updateEventSchema = createEventSchema.partial();

export const listEventsQuery = z.object({
  from: isoDate.optional(),
  to: isoDate.optional(),
  projectId: z.string().optional(),
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().max(200).optional(),
});
