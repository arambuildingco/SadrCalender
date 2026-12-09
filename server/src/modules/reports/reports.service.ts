import fs from 'node:fs/promises';
import path from 'node:path';
import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { env } from '../../config/env';
import { BadRequest, Forbidden, NotFound } from '../../lib/errors';
import { canAccessProject, isManagerial, projectAccessWhere } from '../../lib/permissions';
import { parseDateOnly, parseJalali, toJalaliString, todayJalali } from '../../lib/jalali';
import { kindForMime, uploadedFileUrl } from '../../middleware/upload';

const reportInclude = {
  author: { select: { id: true, fullName: true, avatarUrl: true, role: true, jobTitle: true } },
  project: { select: { id: true, name: true, code: true } },
  task: { select: { id: true, title: true } },
  step: { select: { id: true, title: true } },
  attachments: { orderBy: { createdAt: 'asc' as const } },
} satisfies Prisma.DailyReportInclude;

type ReportPayload = Prisma.DailyReportGetPayload<{ include: typeof reportInclude }>;

function serializeReport(report: ReportPayload) {
  return { ...report, reportDateJalali: toJalaliString(report.reportDate) };
}

export function reportAccessWhere(user: { id: string; role: string }): Prisma.DailyReportWhereInput {
  if (user.role === 'ADMIN') return {};
  const base: Prisma.DailyReportWhereInput[] = [
    { authorId: user.id },
    { visibility: 'SHARED', projectId: null },
  ];
  if (user.role === 'MANAGER') {
    base.push({ visibility: 'SHARED', projectId: { not: null } });
  } else {
    base.push({ visibility: 'SHARED', project: projectAccessWhere(user) });
  }
  return { OR: base };
}

async function canViewReport(user: { id: string; role: string }, report: ReportPayload) {
  if (user.role === 'ADMIN') return true;
  if (report.authorId === user.id) return true;
  if (report.visibility !== 'SHARED') return false;
  if (!report.projectId) return true;
  if (isManagerial(user.role)) return true;

  const project = await prisma.project.findUnique({
    where: { id: report.projectId },
    include: { members: { select: { userId: true } } },
  });
  return project ? canAccessProject(user, project) : false;
}

export async function listReports(
  user: { id: string; role: string },
  query: {
    q?: string;
    projectId?: string;
    taskId?: string;
    stepId?: string;
    authorId?: string;
    type?: 'normal' | 'project' | 'task';
    visibility?: string;
    from?: string;
    to?: string;
    skip: number;
    take: number;
  },
) {
  const where: Prisma.DailyReportWhereInput = {
    AND: [reportAccessWhere(user)],
  };
  const and = where.AND as Prisma.DailyReportWhereInput[];

  if (query.projectId) and.push({ projectId: query.projectId });
  if (query.taskId) and.push({ taskId: query.taskId });
  if (query.stepId) and.push({ stepId: query.stepId });
  if (query.authorId) and.push({ authorId: query.authorId });
  if (query.visibility) and.push({ visibility: query.visibility });
  if (query.type === 'normal') and.push({ projectId: null });
  if (query.type === 'project') and.push({ projectId: { not: null } });
  if (query.type === 'task') and.push({ taskId: { not: null } });
  if (query.from) and.push({ reportDate: { gte: parseDateOnly(query.from) } });
  if (query.to) and.push({ reportDate: { lte: parseDateOnly(query.to) } });
  if (query.q) {
    and.push({
      OR: [{ title: { contains: query.q } }, { content: { contains: query.q } }],
    });
  }

  const [items, total] = await Promise.all([
    prisma.dailyReport.findMany({
      where,
      include: reportInclude,
      orderBy: [{ reportDate: 'desc' }, { createdAt: 'desc' }],
      skip: query.skip,
      take: query.take,
    }),
    prisma.dailyReport.count({ where }),
  ]);

  return { items: items.map(serializeReport), total };
}

export async function getReport(user: { id: string; role: string }, reportId: string) {
  const report = await prisma.dailyReport.findUnique({
    where: { id: reportId },
    include: reportInclude,
  });
  if (!report) throw NotFound('گزارش یافت نشد');
  if (!(await canViewReport(user, report))) throw Forbidden('این گزارش خصوصی است');
  return serializeReport(report);
}

interface ReportInput {
  title: string;
  content: string;
  reportDate?: string;
  jalaliDate?: string;
  hoursWorked?: number | null;
  progress?: number | null;
  visibility?: 'PRIVATE' | 'SHARED';
  projectId?: string | null;
  taskId?: string | null;
  stepId?: string | null;
}

function resolveReportDate(input: { reportDate?: string; jalaliDate?: string }): Date {
  if (input.reportDate) return parseDateOnly(input.reportDate);
  if (input.jalaliDate) return parseJalali(input.jalaliDate);
  const today = todayJalali();
  return parseJalali(`${today.jy}-${String(today.jm).padStart(2, '0')}-${String(today.jd).padStart(2, '0')}`);
}

/**
 * Resolves and validates the project/task/step linkage of a report for the
 * given user, returning the ids that must be stored.
 */
async function resolveLinks(
  user: { id: string; role: string },
  input: Pick<ReportInput, 'projectId' | 'taskId' | 'stepId'>,
) {
  let { projectId, taskId, stepId } = input;

  if (stepId) {
    const step = await prisma.taskStep.findUnique({
      where: { id: stepId },
      include: { task: { include: { project: { include: { members: { select: { userId: true } } } } } } },
    });
    if (!step) throw BadRequest('مرحله انتخاب‌شده یافت نشد');
    if (taskId && step.taskId !== taskId) throw BadRequest('مرحله به این تسک تعلق ندارد');
    if (projectId && step.task.projectId !== projectId) {
      throw BadRequest('مرحله به این پروژه تعلق ندارد');
    }
    if (!canAccessProject(user, step.task.project)) throw Forbidden('شما عضو این پروژه نیستید');
    taskId = step.taskId;
    projectId = step.task.projectId;
  } else if (taskId) {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { project: { include: { members: { select: { userId: true } } } } },
    });
    if (!task) throw BadRequest('تسک انتخاب‌شده یافت نشد');
    if (projectId && task.projectId !== projectId) throw BadRequest('تسک به این پروژه تعلق ندارد');
    if (!canAccessProject(user, task.project)) throw Forbidden('شما عضو این پروژه نیستید');
    projectId = task.projectId;
  } else if (projectId) {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { members: { select: { userId: true } } },
    });
    if (!project) throw BadRequest('پروژه انتخاب‌شده یافت نشد');
    if (!canAccessProject(user, project)) throw Forbidden('شما عضو این پروژه نیستید');
  }

  return { projectId: projectId ?? null, taskId: taskId ?? null, stepId: stepId ?? null };
}

export async function createReport(
  user: { id: string; role: string },
  input: ReportInput,
) {
  const links = await resolveLinks(user, input);
  const reportDate = resolveReportDate(input);

  const report = await prisma.dailyReport.create({
    data: {
      authorId: user.id,
      reportDate,
      title: input.title,
      content: input.content,
      hoursWorked: input.hoursWorked ?? null,
      progress: input.progress ?? null,
      // Project reports are always shared with the project team.
      visibility: links.projectId ? 'SHARED' : input.visibility ?? 'PRIVATE',
      projectId: links.projectId,
      taskId: links.taskId,
      stepId: links.stepId,
    },
    include: reportInclude,
  });

  return serializeReport(report);
}

export async function updateReport(
  user: { id: string; role: string },
  reportId: string,
  input: Partial<ReportInput>,
) {
  const existing = await prisma.dailyReport.findUnique({ where: { id: reportId } });
  if (!existing) throw NotFound('گزارش یافت نشد');
  if (existing.authorId !== user.id && user.role !== 'ADMIN') {
    throw Forbidden('فقط نویسنده گزارش می‌تواند آن را ویرایش کند');
  }

  const linkFieldsChanged =
    input.projectId !== undefined || input.taskId !== undefined || input.stepId !== undefined;
  const links = linkFieldsChanged
    ? await resolveLinks(user, {
        projectId: input.projectId === undefined ? existing.projectId : input.projectId,
        taskId: input.taskId === undefined ? existing.taskId : input.taskId,
        stepId: input.stepId === undefined ? existing.stepId : input.stepId,
      })
    : {
        projectId: existing.projectId,
        taskId: existing.taskId,
        stepId: existing.stepId,
      };

  const report = await prisma.dailyReport.update({
    where: { id: reportId },
    data: {
      title: input.title,
      content: input.content,
      reportDate: input.reportDate || input.jalaliDate ? resolveReportDate(input) : undefined,
      hoursWorked: input.hoursWorked,
      progress: input.progress,
      visibility: links.projectId ? 'SHARED' : input.visibility ?? existing.visibility,
      projectId: links.projectId,
      taskId: links.taskId,
      stepId: links.stepId,
    },
    include: reportInclude,
  });

  return serializeReport(report);
}

export async function deleteReport(user: { id: string; role: string }, reportId: string) {
  const report = await prisma.dailyReport.findUnique({
    where: { id: reportId },
    include: { attachments: true },
  });
  if (!report) throw NotFound('گزارش یافت نشد');
  if (report.authorId !== user.id && user.role !== 'ADMIN') {
    throw Forbidden('فقط نویسنده گزارش می‌تواند آن را حذف کند');
  }

  await prisma.dailyReport.delete({ where: { id: reportId } });
  await Promise.all(
    report.attachments.map(async (attachment) => {
      const relative = attachment.url.replace(/^\/uploads\//, '').split('?')[0];
      const absolute = path.join(env.uploadDir, relative);
      if (absolute.startsWith(env.uploadDir)) {
        await fs.unlink(absolute).catch(() => undefined);
      }
    }),
  );

  return { deleted: true };
}

export async function addAttachments(
  user: { id: string; role: string },
  reportId: string,
  files: Express.Multer.File[],
) {
  const report = await prisma.dailyReport.findUnique({ where: { id: reportId } });
  if (!report) throw NotFound('گزارش یافت نشد');
  if (report.authorId !== user.id && user.role !== 'ADMIN') {
    throw Forbidden('فقط نویسنده گزارش می‌تواند فایل اضافه کند');
  }
  if (!files.length) throw BadRequest('فایلی ارسال نشده است');

  const created = await prisma.$transaction(
    files.map((file) => {
      const relative = path.relative(env.uploadDir, file.path);
      return prisma.reportAttachment.create({
        data: {
          reportId,
          uploadedById: user.id,
          fileName: file.filename,
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
          kind: kindForMime(file.mimetype),
          url: `${env.publicBaseUrl}${uploadedFileUrl(relative)}`,
        },
      });
    }),
  );

  return created;
}

export async function deleteAttachment(
  user: { id: string; role: string },
  reportId: string,
  attachmentId: string,
) {
  const attachment = await prisma.reportAttachment.findUnique({
    where: { id: attachmentId },
    include: { report: { select: { authorId: true } } },
  });
  if (!attachment || attachment.reportId !== reportId) throw NotFound('فایل یافت نشد');
  if (attachment.report.authorId !== user.id && user.role !== 'ADMIN') {
    throw Forbidden('فقط نویسنده گزارش می‌تواند فایل را حذف کند');
  }

  await prisma.reportAttachment.delete({ where: { id: attachmentId } });
  const relative = attachment.url.replace(`${env.publicBaseUrl}/uploads/`, '').split('?')[0];
  const absolute = path.join(env.uploadDir, relative);
  if (absolute.startsWith(env.uploadDir)) await fs.unlink(absolute).catch(() => undefined);

  return { deleted: true };
}
