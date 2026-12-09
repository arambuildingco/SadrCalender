import type { Request } from 'express';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import {
  hashPassword,
  issueTokenPair,
  userPublicSelect,
  verifyPassword,
} from '../../lib/security';
import { BadRequest, Forbidden, Unauthorized } from '../../lib/errors';

export async function login(identifier: string, password: string, userAgent?: string) {
  const value = identifier.trim().toLowerCase();
  const user = await prisma.user.findFirst({
    where: { OR: [{ email: value }, { username: value }] },
  });

  if (!user) throw Unauthorized('ایمیل/نام کاربری یا رمز عبور اشتباه است');
  if (!user.isActive) throw Forbidden('حساب کاربری شما غیرفعال شده است');

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) throw Unauthorized('ایمیل/نام کاربری یا رمز عبور اشتباه است');

  // Housekeeping: drop long-expired refresh tokens for this user.
  await prisma.refreshToken.deleteMany({
    where: { userId: user.id, expiresAt: { lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
  });

  const tokens = await issueTokenPair(user, userAgent);
  const { passwordHash: _omit, ...safeUser } = user;
  return { user: safeUser, tokens };
}

export async function register(
  input: { email: string; username: string; password: string; fullName: string; phone?: string },
  userAgent?: string,
) {
  if (!env.allowSelfRegistration) {
    throw Forbidden(
      'ثبت‌نام آزاد غیرفعال است؛ برای ایجاد حساب با مدیر سیستم تماس بگیرید',
    );
  }

  const email = input.email.toLowerCase();
  const username = input.username.toLowerCase();

  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { username }] },
    select: { email: true, username: true },
  });
  if (existing) {
    throw BadRequest(
      existing.email === email ? 'این ایمیل قبلاً ثبت شده است' : 'این نام کاربری قبلاً ثبت شده است',
    );
  }

  const user = await prisma.user.create({
    data: {
      email,
      username,
      fullName: input.fullName,
      phone: input.phone,
      passwordHash: await hashPassword(input.password),
      role: 'CLIENT',
    },
    select: userPublicSelect,
  });

  const tokens = await issueTokenPair({ id: user.id, role: user.role }, userAgent);
  return { user, tokens };
}

export async function currentUser(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: userPublicSelect });
  if (!user) throw Unauthorized('کاربر یافت نشد');
  return user;
}

export function clientUserAgent(req: Request) {
  return req.headers['user-agent'];
}
