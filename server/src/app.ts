import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { env } from './config/env';
import { prisma } from './lib/prisma';
import { authRouter } from './modules/auth/auth.routes';
import { usersRouter } from './modules/users/users.routes';
import { projectsRouter } from './modules/projects/projects.routes';
import { projectTasksRouter, tasksRouter } from './modules/tasks/tasks.routes';
import { reportsRouter } from './modules/reports/reports.routes';
import { calendarRouter } from './modules/calendar/calendar.routes';
import { dashboardRouter } from './modules/dashboard/dashboard.routes';
import { errorHandler, notFoundHandler } from './middleware/error';

export const app = express();

app.set('trust proxy', 1);
let publicOrigin = '';
try {
  publicOrigin = new URL(env.publicBaseUrl).origin;
} catch {
  publicOrigin = '';
}

app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    // Mobile/native clients and same-origin navigations send no Origin header.
    if (!origin) return callback(null, { origin: true });

    const selfOrigin = `${req.protocol}://${req.get('host')}`;
    const allowed =
      env.corsOrigins.includes('*') ||
      env.corsOrigins.includes(origin) ||
      origin === selfOrigin ||
      (Boolean(publicOrigin) && origin === publicOrigin);

    // Disallowed origins simply receive no CORS headers instead of an error,
    // so same-origin assets and API calls keep working.
    return callback(null, { origin: allowed });
  }),
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  const started = Date.now();
  res.on('finish', () => {
    if (env.nodeEnv !== 'test') {
      console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - started}ms`);
    }
  });
  next();
});

app.get('/api', (_req, res) => {
  res.json({
    name: 'Sadr Reporting API',
    version: '1.0.0',
    endpoints: {
      auth: ['POST /api/auth/login', 'POST /api/auth/refresh', 'POST /api/auth/logout', 'GET /api/auth/me'],
      users: ['GET /api/users', 'POST /api/users', 'GET /api/users/:id', 'PATCH /api/users/:id', 'POST /api/users/:id/role', 'POST /api/users/:id/password', 'DELETE /api/users/:id'],
      projects: ['GET /api/projects', 'POST /api/projects', 'GET /api/projects/:id', 'PATCH /api/projects/:id', 'DELETE /api/projects/:id', 'POST /api/projects/:id/members', 'DELETE /api/projects/:id/members/:userId', 'POST /api/projects/:id/tasks'],
      tasks: ['GET /api/tasks', 'GET /api/tasks/:id', 'PATCH /api/tasks/:id', 'DELETE /api/tasks/:id', 'GET /api/tasks/:id/steps', 'POST /api/tasks/:id/steps', 'PATCH /api/tasks/:id/steps/:stepId', 'DELETE /api/tasks/:id/steps/:stepId'],
      reports: ['GET /api/reports', 'POST /api/reports', 'GET /api/reports/:id', 'PATCH /api/reports/:id', 'DELETE /api/reports/:id', 'POST /api/reports/:id/attachments', 'DELETE /api/reports/:id/attachments/:attachmentId'],
      calendar: ['GET /api/calendar/month/:year/:month', 'GET /api/calendar/holidays', 'POST /api/calendar/sync', 'GET /api/calendar/events', 'POST /api/calendar/events', 'PATCH /api/calendar/events/:id', 'DELETE /api/calendar/events/:id'],
      dashboard: ['GET /api/dashboard'],
    },
  });
});

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ success: true, data: { status: 'ok', time: new Date().toISOString() } });
  } catch {
    res.status(503).json({ success: false, error: { code: 'DB_UNAVAILABLE', message: 'پایگاه داده در دسترس نیست' } });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/projects', projectTasksRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/calendar', calendarRouter);
app.use('/api/dashboard', dashboardRouter);

app.use('/uploads', express.static(env.uploadDir, { fallthrough: true, maxAge: '7d' }));

app.use('/api', notFoundHandler);

if (fs.existsSync(env.webDist)) {
  app.use(express.static(env.webDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/uploads')) return next();
    return res.sendFile(path.join(env.webDist, 'index.html'));
  });
}

app.use(errorHandler);
