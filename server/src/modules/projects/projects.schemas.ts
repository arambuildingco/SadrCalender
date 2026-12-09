import { z } from 'zod';
import { isoDate } from '../../lib/dateSchemas';

export const projectStatus = z.enum(['PLANNED', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED']);
export const priority = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

const optionalDate = isoDate.optional().nullable();
const optionalText = z.string().trim().max(5000).optional().nullable();

export const createProjectSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .regex(/^[A-Za-z0-9-]+$/, 'کد پروژه فقط شامل حروف انگلیسی، عدد و خط تیره')
    .optional(),
  name: z.string().trim().min(2, 'نام پروژه را وارد کنید').max(200),
  description: optionalText,
  status: projectStatus.default('ACTIVE'),
  priority: priority.default('MEDIUM'),
  startDate: optionalDate,
  endDate: optionalDate,
  budget: z.coerce.number().nonnegative().optional().nullable(),
  location: optionalText,
  clientId: z.string().optional().nullable(),
  progress: z.coerce.number().int().min(0).max(100).optional(),
  members: z
    .array(
      z.object({
        userId: z.string().min(1),
        roleOnProject: z.enum(['MANAGER', 'MEMBER', 'CLIENT']).default('MEMBER'),
      }),
    )
    .optional(),
});

export const updateProjectSchema = createProjectSchema.partial();

export const listProjectsQuery = z.object({
  q: z.string().trim().optional(),
  status: projectStatus.optional(),
  priority: priority.optional(),
  clientId: z.string().optional(),
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
});

export const addMemberSchema = z.object({
  userId: z.string().min(1),
  roleOnProject: z.enum(['MANAGER', 'MEMBER', 'CLIENT']).default('MEMBER'),
});
