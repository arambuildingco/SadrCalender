import { Router } from 'express';
import { asyncHandler, sendData } from '../../lib/http';
import { authenticate } from '../../middleware/auth';
import { getDashboard } from './dashboard.service';

export const dashboardRouter = Router();

dashboardRouter.use(authenticate);

dashboardRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    sendData(res, await getDashboard(req.user!));
  }),
);
