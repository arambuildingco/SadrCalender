import { Router } from 'express';
import { asyncHandler, pagination, sendData, sendList } from '../../lib/http';
import { validate } from '../../middleware/validate';
import { authenticate, requireAdmin, requireManager } from '../../middleware/auth';
import {
  addMemberSchema,
  createProjectSchema,
  listProjectsQuery,
  updateProjectSchema,
} from './projects.schemas';
import {
  addMember,
  createProject,
  deleteProject,
  getProject,
  listProjects,
  removeMember,
  updateProject,
} from './projects.service';

export const projectsRouter = Router();

projectsRouter.use(authenticate);

projectsRouter.get(
  '/',
  validate({ query: listProjectsQuery }),
  asyncHandler(async (req, res) => {
    const paging = pagination(req.query as Record<string, unknown>);
    const { items, total } = await listProjects(req.user!, {
      q: req.query.q as string | undefined,
      status: req.query.status as string | undefined,
      priority: req.query.priority as string | undefined,
      clientId: req.query.clientId as string | undefined,
      skip: paging.skip,
      take: paging.take,
    });
    sendList(res, items, { page: paging.page, pageSize: paging.pageSize, total });
  }),
);

projectsRouter.post(
  '/',
  requireManager,
  validate({ body: createProjectSchema }),
  asyncHandler(async (req, res) => {
    sendData(res, await createProject(req.user!.id, req.body), 201);
  }),
);

projectsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    sendData(res, await getProject(req.user!, req.params.id));
  }),
);

projectsRouter.patch(
  '/:id',
  requireManager,
  validate({ body: updateProjectSchema }),
  asyncHandler(async (req, res) => {
    sendData(res, await updateProject(req.user!, req.params.id, req.body));
  }),
);

projectsRouter.delete(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    sendData(res, await deleteProject(req.params.id));
  }),
);

projectsRouter.post(
  '/:id/members',
  requireManager,
  validate({ body: addMemberSchema }),
  asyncHandler(async (req, res) => {
    sendData(res, await addMember(req.params.id, req.body.userId, req.body.roleOnProject), 201);
  }),
);

projectsRouter.delete(
  '/:id/members/:userId',
  requireManager,
  asyncHandler(async (req, res) => {
    sendData(res, await removeMember(req.params.id, req.params.userId));
  }),
);
