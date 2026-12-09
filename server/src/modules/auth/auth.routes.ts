import { Router } from 'express';
import { asyncHandler, sendData } from '../../lib/http';
import { validate } from '../../middleware/validate';
import { authenticate } from '../../middleware/auth';
import { rateLimit } from '../../lib/rateLimit';
import { loginSchema, refreshSchema, registerSchema } from './auth.schemas';
import { currentUser, login, register } from './auth.service';
import { revokeRefreshToken, rotateRefreshToken } from '../../lib/security';

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'تلاش‌های ورود بیش از حد مجاز است؛ چند دقیقه بعد تلاش کنید',
});

authRouter.post(
  '/login',
  authLimiter,
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const result = await login(req.body.identifier, req.body.password, req.headers['user-agent']);
    sendData(res, result);
  }),
);

authRouter.post(
  '/register',
  authLimiter,
  validate({ body: registerSchema }),
  asyncHandler(async (req, res) => {
    const result = await register(req.body, req.headers['user-agent']);
    sendData(res, result, 201);
  }),
);

authRouter.post(
  '/refresh',
  validate({ body: refreshSchema }),
  asyncHandler(async (req, res) => {
    const tokens = await rotateRefreshToken(req.body.refreshToken, req.headers['user-agent']);
    sendData(res, { tokens });
  }),
);

authRouter.post(
  '/logout',
  validate({ body: refreshSchema.partial() }),
  asyncHandler(async (req, res) => {
    if (req.body?.refreshToken) await revokeRefreshToken(req.body.refreshToken);
    sendData(res, { revoked: true });
  }),
);

authRouter.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    sendData(res, await currentUser(req.user!.id));
  }),
);
