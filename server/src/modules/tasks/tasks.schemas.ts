import { z } from 'zod';
import { isoDate } from '../../lib/dateSchemas';

export const taskStatus = z.enum(['TODO', 'IN_PROGRESS', 'BLOCKED', 'DONE', 'CANCELLED']);
export const priority = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

const optionalDate = isoDate.optional().nullable();

export const stepInputSchema = z.object({
  title: z.string().trim().min(1, 'عنوان مرحله را وارد کنید').max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  dueDate: optionalDate,
  sortOrder: z.coerce.number().int().min(0).optional(),
});

export const createTaskSchema = z.object({
  title: z.string().trim().min(2, 'عنوان تسک را وارد کنید').max(250),
  description: z.string().trim().max(5000).optional().nullable(),
  parentId: z.string().optional().nullable(),
  status: taskStatus.default('TODO'),
  priority: priority.default('MEDIUM'),
  assigneeId: z.string().optional().nullable(),
  startDate: optionalDate,
  dueDate: optionalDate,
  sortOrder: z.coerce.number().int().min(0).optional(),
  progress: z.coerce.number().int().min(0).max(100).optional(),
  steps: z.array(stepInputSchema).max(50).optional(),
});

export const updateTaskSchema = createTaskSchema.partial().omit({ steps: true });

export const updateStepSchema = stepInputSchema.partial().extend({
  isDone: z.boolean().optional(),
});

export const listTasksQuery = z.object({
  projectId: z.string().optional(),
  status: taskStatus.optional(),
  assigneeId: z.string().optional(),
  q: z.string().trim().optional(),
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
});
