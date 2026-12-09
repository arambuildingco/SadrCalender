import { z } from 'zod';

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'ایمیل یا نام کاربری را وارد کنید'),
  password: z.string().min(1, 'رمز عبور را وارد کنید'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(20, 'توکن تازه‌سازی نامعتبر است'),
});

export const registerSchema = z.object({
  email: z.string().trim().email('ایمیل نامعتبر است'),
  username: z
    .string()
    .trim()
    .min(3, 'نام کاربری حداقل ۳ کاراکتر است')
    .regex(/^[a-zA-Z0-9._-]+$/, 'نام کاربری فقط می‌تواند شامل حروف انگلیسی، عدد، نقطه، خط تیره و زیرخط باشد'),
  password: z.string().min(8, 'رمز عبور حداقل ۸ کاراکتر است'),
  fullName: z.string().trim().min(3, 'نام و نام خانوادگی را وارد کنید'),
  phone: z.string().trim().max(20).optional(),
});
