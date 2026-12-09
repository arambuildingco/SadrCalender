import type { NextFunction, Request, Response } from 'express';
import { AppError } from './errors';

/**
 * Small in-memory fixed-window rate limiter, suitable for a single-process
 * deployment. For a clustered deployment swap it for a Redis-backed limiter.
 */
export function rateLimit(options: { windowMs: number; max: number; message?: string }) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip ?? 'unknown'}:${req.path}`;
    const now = Date.now();
    const entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + options.windowMs });
      return next();
    }

    entry.count += 1;
    if (entry.count > options.max) {
      res.setHeader('Retry-After', Math.ceil((entry.resetAt - now) / 1000));
      return next(
        new AppError(
          429,
          'RATE_LIMITED',
          options.message ?? 'تعداد درخواست‌ها بیش از حد مجاز است؛ کمی بعد تلاش کنید',
        ),
      );
    }
    return next();
  };
}
