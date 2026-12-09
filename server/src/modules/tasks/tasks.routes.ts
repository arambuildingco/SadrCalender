import { Router } from 'express';
import { asyncHandler, pagination, sendData, sendList } from '../../lib/http';
import { validate } from '../../middleware/validate';
import { authenticate, requireManager } from '../../middleware/auth';
import {
  createTaskSchema,
  listTasksQuery,
  stepInputSchema,
  updateStepSchema,
  updateTaskSchema,
} from './tasks.schemas';
import {
  createStep,
  createTask,
  deleteStep,
  deleteTask,
  getTask,
  listSteps,
  listTasks,
  updateStep,
  updateTask,
} from './tasks.service';

export const tasksRouter = Router();
export const projectTasksRouter = Router();

tasksRouter.use(authenticate);
projectTasksRouter.use(authenticate);

projectTasksRouter.post(
  '/:projectId/tasks',
  requireManager,
  validate({ body: createTaskSchema }),
  asyncHandler(async (req, res) => {
    sendData(res, await createTask(req.user!.id, req.params.projectId, req.body), 201);
  }),
);

tasksRouter.get(
  '/',
  validate({ query: listTasksQuery }),
  asyncHandler(async (req, res) => {
    const paging = pagination(req.query as Record<string, unknown>);
    const { items, total } = await listTasks(req.user!, {
      projectId: req.query.projectId as string | undefined,
      status: req.query.status as string | undefined,
      assigneeId: req.query.assigneeId as string | undefined,
      q: req.query.q as string | undefined,
      skip: paging.skip,
      take: paging.take,
    });
    sendList(res, items, { page: paging.page, pageSize: paging.pageSize, total });
  }),
);

tasksRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    sendData(res, await getTask(req.user!, req.params.id));
  }),
);

tasksRouter.patch(
  '/:id',
  validate({ body: updateTaskSchema }),
  asyncHandler(async (req, res) => {
    sendData(res, await updateTask(req.user!, req.params.id, req.body));
  }),
);

tasksRouter.delete(
  '/:id',
  requireManager,
  asyncHandler(async (req, res) => {
    sendData(res, await deleteTask(req.params.id));
  }),
);

tasksRouter.get(
  '/:id/steps',
  asyncHandler(async (req, res) => {
    sendData(res, await listSteps(req.user!, req.params.id));
  }),
);

tasksRouter.post(
  '/:id/steps',
  requireManager,
  validate({ body: stepInputSchema }),
  asyncHandler(async (req, res) => {
    sendData(res, await createStep(req.params.id, req.body), 201);
  }),
);

tasksRouter.patch(
  '/:id/steps/:stepId',
  validate({ body: updateStepSchema }),
  asyncHandler(async (req, res) => {
    sendData(res, await updateStep(req.user!, req.params.id, req.params.stepId, req.body));
  }),
);

tasksRouter.delete(
  '/:id/steps/:stepId',
  requireManager,
  asyncHandler(async (req, res) => {
    sendData(res, await deleteStep(req.params.id, req.params.stepId));
  }),
);
