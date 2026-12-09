import { Router } from 'express';
import { asyncHandler, pagination, sendData, sendList } from '../../lib/http';
import { validate } from '../../middleware/validate';
import { authenticate } from '../../middleware/auth';
import { rateLimit } from '../../lib/rateLimit';
import {
  createEventSchema,
  holidaysQuery,
  listEventsQuery,
  monthParams,
  monthQuery,
  syncSchema,
  updateEventSchema,
} from './calendar.schemas';
import {
  createEvent,
  deleteEvent,
  forceSync,
  getEvent,
  getHolidays,
  getMonth,
  listEvents,
  updateEvent,
} from './calendar.service';

export const calendarRouter = Router();

calendarRouter.use(authenticate);

const syncLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: 'همگام‌سازی تقویم بیش از حد مجاز است؛ کمی بعد تلاش کنید',
});

calendarRouter.get(
  '/month/:year/:month',
  validate({ params: monthParams, query: monthQuery }),
  asyncHandler(async (req, res) => {
    const { year, month } = req.params as unknown as { year: number; month: number };
    sendData(res, await getMonth(req.user!, year, month, req.query.refresh === 'true'));
  }),
);

calendarRouter.get(
  '/holidays',
  validate({ query: holidaysQuery }),
  asyncHandler(async (req, res) => {
    const { year, month } = req.query as unknown as { year: number; month: number };
    sendData(res, await getHolidays(year, month));
  }),
);

calendarRouter.post(
  '/sync',
  syncLimiter,
  validate({ body: syncSchema }),
  asyncHandler(async (req, res) => {
    sendData(res, await forceSync(req.body.year, req.body.month));
  }),
);

calendarRouter.get(
  '/events',
  validate({ query: listEventsQuery }),
  asyncHandler(async (req, res) => {
    const paging = pagination(req.query as Record<string, unknown>);
    const { items, total } = await listEvents(req.user!, {
      from: req.query.from as string | undefined,
      to: req.query.to as string | undefined,
      projectId: req.query.projectId as string | undefined,
      skip: paging.skip,
      take: paging.take,
    });
    sendList(res, items, { page: paging.page, pageSize: paging.pageSize, total });
  }),
);

calendarRouter.post(
  '/events',
  validate({ body: createEventSchema }),
  asyncHandler(async (req, res) => {
    sendData(res, await createEvent(req.user!, req.body), 201);
  }),
);

calendarRouter.get(
  '/events/:id',
  asyncHandler(async (req, res) => {
    sendData(res, await getEvent(req.user!, req.params.id));
  }),
);

calendarRouter.patch(
  '/events/:id',
  validate({ body: updateEventSchema }),
  asyncHandler(async (req, res) => {
    sendData(res, await updateEvent(req.user!, req.params.id, req.body));
  }),
);

calendarRouter.delete(
  '/events/:id',
  asyncHandler(async (req, res) => {
    sendData(res, await deleteEvent(req.user!, req.params.id));
  }),
);
