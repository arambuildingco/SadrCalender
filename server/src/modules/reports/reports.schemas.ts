import { z } from 'zod';
import { isoDate, jalaliDate } from '../../lib/dateSchemas';

export const reportVisibility = z.enum(['PRIVATE', 'SHARED']);

export const createReportSchema = z
  .object({
    title: z.string().trim().min(2, 'عنوان گزارش را وارد کنید').max(250),
    content: z.string().trim().min(2, 'متن گزارش را وارد کنید').max(20000),
    reportDate: isoDate.optional(),
    jalaliDate: jalaliDate.optional(),
    hoursWorked: z.coerce.number().min(0).max(24).optional().nullable(),
    progress: z.coerce.number().int().min(0).max(100).optional().nullable(),
    visibility: reportVisibility.default('PRIVATE'),
    projectId: z.string().optional().nullable(),
    taskId: z.string().optional().nullable(),
    stepId: z.string().optional().nullable(),
  })
  .refine((data) => Boolean(data.reportDate || data.jalaliDate), {
    message: 'تاریخ گزارش الزامی است',
    path: ['reportDate'],
  });

export const updateReportSchema = z.object({
  title: z.string().trim().min(2).max(250).optional(),
  content: z.string().trim().min(2).max(20000).optional(),
  reportDate: isoDate.optional(),
  jalaliDate: jalaliDate.optional(),
  hoursWorked: z.coerce.number().min(0).max(24).optional().nullable(),
  progress: z.coerce.number().int().min(0).max(100).optional().nullable(),
  visibility: reportVisibility.optional(),
  projectId: z.string().optional().nullable(),
  taskId: z.string().optional().nullable(),
  stepId: z.string().optional().nullable(),
});

export const listReportsQuery = z.object({
  q: z.string().trim().optional(),
  projectId: z.string().optional(),
  taskId: z.string().optional(),
  stepId: z.string().optional(),
  authorId: z.string().optional(),
  type: z.enum(['normal', 'project', 'task']).optional(),
  visibility: reportVisibility.optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
});
