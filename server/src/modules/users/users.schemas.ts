import { z } from 'zod';
import { isoDate } from '../../lib/dateSchemas';

const username = z
  .string()
  .trim()
  .min(3, 'نام کاربری حداقل ۳ کاراکتر است')
  .regex(/^[a-zA-Z0-9._-]+$/, 'نام کاربری فقط شامل حروف انگلیسی، عدد، نقطه، خط تیره و زیرخط');

const optionalText = z.string().trim().max(500).optional().nullable();
const optionalDate = isoDate.optional().nullable();

export const roleSchema = z.enum(['ADMIN', 'MANAGER', 'CLIENT']);

export const createUserSchema = z.object({
  email: z.string().trim().email('ایمیل نامعتبر است'),
  username,
  password: z.string().min(8, 'رمز عبور حداقل ۸ کاراکتر است'),
  fullName: z.string().trim().min(3, 'نام و نام خانوادگی را وارد کنید'),
  role: roleSchema.default('CLIENT'),
  phone: optionalText,
  nationalId: optionalText,
  employeeCode: optionalText,
  jobTitle: optionalText,
  department: optionalText,
  hireDate: optionalDate,
  birthDate: optionalDate,
  address: optionalText,
  avatarUrl: optionalText,
});

export const updateUserSchema = z.object({
  fullName: z.string().trim().min(3).optional(),
  phone: optionalText,
  nationalId: optionalText,
  employeeCode: optionalText,
  jobTitle: optionalText,
  department: optionalText,
  hireDate: optionalDate,
  birthDate: optionalDate,
  address: optionalText,
  avatarUrl: optionalText,
  email: z.string().trim().email().optional(),
  username: username.optional(),
  isActive: z.boolean().optional(),
});

export const updateRoleSchema = z.object({ role: roleSchema });

export const changePasswordSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8, 'رمز عبور جدید حداقل ۸ کاراکتر است'),
});

export const listUsersQuery = z.object({
  q: z.string().trim().optional(),
  role: roleSchema.optional(),
  isActive: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
});
