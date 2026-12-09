import { Router } from 'express';
import { asyncHandler, pagination, sendData, sendList } from '../../lib/http';
import { validate } from '../../middleware/validate';
import { authenticate } from '../../middleware/auth';
import { upload } from '../../middleware/upload';
import {
  createReportSchema,
  listReportsQuery,
  updateReportSchema,
} from './reports.schemas';
import {
  addAttachments,
  createReport,
  deleteAttachment,
  deleteReport,
  getReport,
  listReports,
  updateReport,
} from './reports.service';

export const reportsRouter = Router();

reportsRouter.use(authenticate);

reportsRouter.get(
  '/',
  validate({ query: listReportsQuery }),
  asyncHandler(async (req, res) => {
    const paging = pagination(req.query as Record<string, unknown>);
    const { items, total } = await listReports(req.user!, {
      q: req.query.q as string | undefined,
      projectId: req.query.projectId as string | undefined,
      taskId: req.query.taskId as string | undefined,
      stepId: req.query.stepId as string | undefined,
      authorId: req.query.authorId as string | undefined,
      type: req.query.type as 'normal' | 'project' | 'task' | undefined,
      visibility: req.query.visibility as string | undefined,
      from: req.query.from as string | undefined,
      to: req.query.to as string | undefined,
      skip: paging.skip,
      take: paging.take,
    });
    sendList(res, items, { page: paging.page, pageSize: paging.pageSize, total });
  }),
);

reportsRouter.post(
  '/',
  validate({ body: createReportSchema }),
  asyncHandler(async (req, res) => {
    sendData(res, await createReport(req.user!, req.body), 201);
  }),
);

reportsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    sendData(res, await getReport(req.user!, req.params.id));
  }),
);

reportsRouter.patch(
  '/:id',
  validate({ body: updateReportSchema }),
  asyncHandler(async (req, res) => {
    sendData(res, await updateReport(req.user!, req.params.id, req.body));
  }),
);

reportsRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    sendData(res, await deleteReport(req.user!, req.params.id));
  }),
);

reportsRouter.post(
  '/:id/attachments',
  upload.array('files', 10),
  asyncHandler(async (req, res) => {
    sendData(res, await addAttachments(req.user!, req.params.id, req.files as Express.Multer.File[]), 201);
  }),
);

reportsRouter.delete(
  '/:id/attachments/:attachmentId',
  asyncHandler(async (req, res) => {
    sendData(res, await deleteAttachment(req.user!, req.params.id, req.params.attachmentId));
  }),
);
