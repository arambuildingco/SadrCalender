import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { Forbidden, Unauthorized } from '../lib/errors';
import type { Role } from '../types/domain';

interface AccessPayload {
  sub: string;
  type: 'access';
}

export interface TokenUser {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: Role;
  isActive: boolean;
}

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

/**
 * Verifies the bearer token and always reloads the user so that role changes
 * and deactivations take effect immediately.
 */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) return next(Unauthorized());

  try {
    const payload = jwt.verify(token, env.accessSecret) as AccessPayload;
    if (payload.type !== 'access') return next(Unauthorized('توکن نامعتبر است'));

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        username: true,
        fullName: true,
        role: true,
        isActive: true,
      },
    });

    if (!user) return next(Unauthorized('کاربر یافت نشد'));
    if (!user.isActive) return next(Forbidden('حساب کاربری شما غیرفعال شده است'));

    req.user = { ...user, role: user.role as Role };
    return next();
  } catch {
    return next(Unauthorized('توکن منقضی یا نامعتبر است'));
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(Unauthorized());
    if (!roles.includes(req.user.role)) return next(Forbidden());
    return next();
  };
}

export const requireManager = requireRole('ADMIN', 'MANAGER');
export const requireAdmin = requireRole('ADMIN');
