import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { User } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from './prisma';
import { Forbidden, Unauthorized } from './errors';

export const userPublicSelect = {
  id: true,
  email: true,
  username: true,
  fullName: true,
  role: true,
  isActive: true,
  phone: true,
  nationalId: true,
  employeeCode: true,
  jobTitle: true,
  department: true,
  hireDate: true,
  birthDate: true,
  address: true,
  avatarUrl: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const hashPassword = (password: string) => bcrypt.hash(password, 10);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

export function signAccessToken(user: Pick<User, 'id' | 'role'>): string {
  return jwt.sign({ sub: user.id, role: user.role, type: 'access' }, env.accessSecret, {
    expiresIn: env.accessTtl as jwt.SignOptions['expiresIn'],
  });
}

export async function issueTokenPair(
  user: Pick<User, 'id' | 'role'>,
  userAgent?: string,
) {
  const accessToken = signAccessToken(user);
  const refreshToken = crypto.randomBytes(48).toString('base64url');
  const expiresAt = new Date(Date.now() + env.refreshTtlDays * 24 * 60 * 60 * 1000);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt,
      userAgent: userAgent?.slice(0, 250),
    },
  });

  return {
    accessToken,
    refreshToken,
    tokenType: 'Bearer',
    expiresIn: env.accessTtl,
    refreshExpiresAt: expiresAt.toISOString(),
  };
}

export async function rotateRefreshToken(rawToken: string, userAgent?: string) {
  const record = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
    include: { user: true },
  });

  if (!record || record.revokedAt || record.expiresAt.getTime() < Date.now()) {
    throw Unauthorized('نشست شما منقضی شده است؛ دوباره وارد شوید');
  }
  if (!record.user.isActive) {
    throw Forbidden('حساب کاربری شما غیرفعال است');
  }

  await prisma.refreshToken.update({
    where: { id: record.id },
    data: { revokedAt: new Date() },
  });

  return issueTokenPair(record.user, userAgent);
}

export async function revokeRefreshToken(rawToken: string) {
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(rawToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllUserTokens(userId: string) {
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
