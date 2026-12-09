import { Router } from 'express';
import { asyncHandler, pagination, sendData, sendList } from '../../lib/http';
import { validate } from '../../middleware/validate';
import { authenticate, requireAdmin, requireManager } from '../../middleware/auth';
import { Forbidden } from '../../lib/errors';
import {
  changePasswordSchema,
  createUserSchema,
  listUsersQuery,
  updateRoleSchema,
  updateUserSchema,
} from './users.schemas';
import {
  changePassword,
  createUser,
  deactivateUser,
  getUser,
  listUsers,
  updateRole,
  updateUser,
} from './users.service';

export const usersRouter = Router();

usersRouter.use(authenticate);

usersRouter.get(
  '/',
  requireManager,
  validate({ query: listUsersQuery }),
  asyncHandler(async (req, res) => {
    const paging = pagination(req.query as Record<string, unknown>);
    const { items, total } = await listUsers({
      q: req.query.q as string | undefined,
      role: req.query.role as string | undefined,
      isActive: req.query.isActive as string | undefined,
      skip: paging.skip,
      take: paging.take,
    });
    sendList(res, items, { page: paging.page, pageSize: paging.pageSize, total });
  }),
);

usersRouter.post(
  '/',
  requireAdmin,
  validate({ body: createUserSchema }),
  asyncHandler(async (req, res) => {
    sendData(res, await createUser(req.body), 201);
  }),
);

usersRouter.get(
  '/:id',
  requireManager,
  asyncHandler(async (req, res) => {
    sendData(res, await getUser(req.params.id));
  }),
);

usersRouter.patch(
  '/:id',
  validate({ body: updateUserSchema }),
  asyncHandler(async (req, res) => {
    const isSelf = req.user!.id === req.params.id;
    if (req.user!.role !== 'ADMIN' && !isSelf) throw Forbidden();
    sendData(res, await updateUser(req.user!, req.params.id, req.body));
  }),
);

usersRouter.post(
  '/:id/role',
  requireAdmin,
  validate({ body: updateRoleSchema }),
  asyncHandler(async (req, res) => {
    sendData(res, await updateRole(req.user!.id, req.params.id, req.body.role));
  }),
);

usersRouter.post(
  '/:id/password',
  validate({ body: changePasswordSchema }),
  asyncHandler(async (req, res) => {
    sendData(
      res,
      await changePassword(req.user!, req.params.id, req.body.currentPassword, req.body.newPassword),
    );
  }),
);

usersRouter.delete(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    sendData(res, await deactivateUser(req.user!.id, req.params.id));
  }),
);

