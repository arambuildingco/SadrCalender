import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { BadRequest, Forbidden, NotFound } from '../../lib/errors';
import { canAccessProject, isManagerial, projectAccessWhere } from '../../lib/permissions';
import { recalculateProjectProgress } from '../projects/projects.service';

const taskInclude = {
  assignee: { select: { id: true, fullName: true, avatarUrl: true, email: true } },
  createdBy: { select: { id: true, fullName: true } },
  steps: { orderBy: { sortOrder: 'asc' as const } },
  _count: { select: { reports: true, subtasks: true } },
} satisfies Prisma.TaskInclude;

const taskDetailInclude = {
  ...taskInclude,
  project: { select: { id: true, name: true, code: true } },
  subtasks: { include: taskInclude, orderBy: { sortOrder: 'asc' as const } },
  parent: { select: { id: true, title: true } },
} satisfies Prisma.TaskInclude;

function toDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return new Date(`${value}T00:00:00.000Z`);
}

function assertDateOrder(start: Date | null | undefined, end: Date | null | undefined) {
  if (start && end && end.getTime() < start.getTime()) {
    throw BadRequest('تاریخ پایان تسک نمی‌تواند قبل از تاریخ شروع باشد');
  }
}

async function requireProject(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: { members: { select: { userId: true } } },
  });
  if (!project) throw NotFound('پروژه یافت نشد');
  return project;
}

async function ensureAssigneeMembership(projectId: string, assigneeId: string) {
  const user = await prisma.user.findUnique({
    where: { id: assigneeId },
    select: { id: true, role: true, isActive: true },
  });
  if (!user || !user.isActive) throw BadRequest('کاربر مسئول یافت نشد یا غیرفعال است');
  // Being assigned a task must grant access to the owning project.
  await prisma.projectMember.upsert({
    where: { projectId_userId: { projectId, userId: assigneeId } },
    update: {},
    create: { projectId, userId: assigneeId, roleOnProject: 'MEMBER' },
  });
}

export async function listTasks(
  user: { id: string; role: string },
  query: {
    projectId?: string;
    status?: string;
    assigneeId?: string;
    q?: string;
    skip: number;
    take: number;
  },
) {
  if (query.projectId) {
    const project = await requireProject(query.projectId);
    if (!canAccessProject(user, project)) throw Forbidden('شما عضو این پروژه نیستید');
  }

  const where: Prisma.TaskWhereInput = {
    project: projectAccessWhere(user),
  };
  if (query.projectId) where.projectId = query.projectId;
  if (query.status) where.status = query.status;
  if (query.assigneeId) where.assigneeId = query.assigneeId;
  if (query.q) {
    where.OR = [{ title: { contains: query.q } }, { description: { contains: query.q } }];
  }

  const [items, total] = await Promise.all([
    prisma.task.findMany({
      where,
      include: taskInclude,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      skip: query.skip,
      take: query.take,
    }),
    prisma.task.count({ where }),
  ]);

  return { items, total };
}

export async function getTask(user: { id: string; role: string }, taskId: string) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { ...taskDetailInclude, project: { include: { members: { select: { userId: true } } } } },
  });
  if (!task) throw NotFound('تسک یافت نشد');
  if (!canAccessProject(user, { ...task.project, members: task.project.members })) {
    throw Forbidden('شما عضو این پروژه نیستید');
  }
  return task;
}

export async function createTask(actorId: string, projectId: string, input: Record<string, unknown>) {
  const project = await requireProject(projectId);

  if (input.parentId) {
    const parent = await prisma.task.findUnique({ where: { id: input.parentId as string } });
    if (!parent || parent.projectId !== projectId) {
      throw BadRequest('تسک والد باید متعلق به همین پروژه باشد');
    }
  }

  const startDate = toDate(input.startDate as string | null | undefined);
  const dueDate = toDate(input.dueDate as string | null | undefined);
  assertDateOrder(startDate, dueDate);

  if (input.assigneeId) {
    await ensureAssigneeMembership(projectId, input.assigneeId as string);
  }

  const steps = (input.steps as Record<string, unknown>[] | undefined) ?? [];
  const task = await prisma.task.create({
    data: {
      projectId,
      createdById: actorId,
      title: input.title as string,
      description: (input.description as string) ?? null,
      parentId: (input.parentId as string) ?? null,
      status: (input.status as string) ?? 'TODO',
      priority: (input.priority as string) ?? 'MEDIUM',
      assigneeId: (input.assigneeId as string) ?? null,
      startDate,
      dueDate,
      sortOrder: (input.sortOrder as number) ?? 0,
      progress: (input.progress as number) ?? 0,
      steps: {
        create: steps.map((step, index) => ({
          title: step.title as string,
          description: (step.description as string) ?? null,
          dueDate: toDate(step.dueDate as string | null | undefined),
          sortOrder: (step.sortOrder as number) ?? index,
        })),
      },
    },
    include: taskInclude,
  });

  if (!project) throw NotFound('پروژه یافت نشد');
  await recalculateProjectProgress(projectId);
  return task;
}

const ASSIGNEE_EDITABLE = ['status', 'progress', 'description'] as const;

export async function updateTask(
  actor: { id: string; role: string },
  taskId: string,
  input: Record<string, unknown>,
) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) throw NotFound('تسک یافت نشد');

  const managerial = isManagerial(actor.role);
  const isAssignee = task.assigneeId === actor.id;
  if (!managerial && !isAssignee) {
    throw Forbidden('فقط مدیر پروژه یا مسئول تسک می‌تواند آن را ویرایش کند');
  }

  const allowed = managerial
    ? ([
        'title',
        'description',
        'status',
        'priority',
        'assigneeId',
        'startDate',
        'dueDate',
        'sortOrder',
        'progress',
        'parentId',
      ] as const)
    : ASSIGNEE_EDITABLE;

  const data: Prisma.TaskUpdateInput = {};
  for (const key of allowed) {
    if (input[key] === undefined) continue;
    if (key === 'startDate' || key === 'dueDate') {
      (data as Record<string, unknown>)[key] = toDate(input[key] as string | null);
    } else if (key === 'assigneeId') {
      const assigneeId = input.assigneeId as string | null;
      if (assigneeId) {
        await ensureAssigneeMembership(task.projectId, assigneeId);
        data.assignee = { connect: { id: assigneeId } };
      } else {
        data.assignee = { disconnect: true };
      }
    } else if (key === 'parentId') {
      const parentId = input.parentId as string | null;
      if (parentId) {
        if (parentId === taskId) throw BadRequest('تسک نمی‌تواند والد خودش باشد');
        const parent = await prisma.task.findUnique({ where: { id: parentId } });
        if (!parent || parent.projectId !== task.projectId) {
          throw BadRequest('تسک والد باید متعلق به همین پروژه باشد');
        }
        data.parent = { connect: { id: parentId } };
      } else {
        data.parent = { disconnect: true };
      }
    } else {
      (data as Record<string, unknown>)[key] = input[key];
    }
  }

  const start = data.startDate as Date | undefined;
  const end = data.dueDate as Date | undefined;
  assertDateOrder(
    start === undefined ? task.startDate : start,
    end === undefined ? task.dueDate : end,
  );

  if (input.status === 'DONE') data.progress = 100;
  else if (input.progress === 100 && input.status === undefined) data.status = 'DONE';
  else if (input.progress !== undefined && (input.progress as number) < 100 && task.status === 'DONE' && input.status === undefined) {
    data.status = 'IN_PROGRESS';
  }

  if (Object.keys(data).length === 0) return prisma.task.findUniqueOrThrow({ where: { id: taskId }, include: taskInclude });

  const updated = await prisma.task.update({
    where: { id: taskId },
    data,
    include: taskInclude,
  });
  await recalculateProjectProgress(task.projectId);
  return updated;
}

export async function deleteTask(taskId: string) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) throw NotFound('تسک یافت نشد');
  await prisma.task.delete({ where: { id: taskId } });
  await recalculateProjectProgress(task.projectId);
  return { deleted: true };
}

async function requireTaskAccess(user: { id: string; role: string }, taskId: string) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { project: { include: { members: { select: { userId: true } } } } },
  });
  if (!task) throw NotFound('تسک یافت نشد');
  if (!canAccessProject(user, task.project)) throw Forbidden('شما عضو این پروژه نیستید');
  return task;
}

export async function listSteps(user: { id: string; role: string }, taskId: string) {
  await requireTaskAccess(user, taskId);
  return prisma.taskStep.findMany({ where: { taskId }, orderBy: { sortOrder: 'asc' } });
}

export async function createStep(taskId: string, input: Record<string, unknown>) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) throw NotFound('تسک یافت نشد');

  return prisma.taskStep.create({
    data: {
      taskId,
      title: input.title as string,
      description: (input.description as string) ?? null,
      dueDate: toDate(input.dueDate as string | null | undefined),
      sortOrder: (input.sortOrder as number) ?? 0,
    },
  });
}

export async function updateStep(
  user: { id: string; role: string },
  taskId: string,
  stepId: string,
  input: Record<string, unknown>,
) {
  const task = await requireTaskAccess(user, taskId);
  const step = await prisma.taskStep.findUnique({ where: { id: stepId } });
  if (!step || step.taskId !== taskId) throw NotFound('مرحله یافت نشد');

  const managerial = isManagerial(user.role);
  const isAssignee = task.assigneeId === user.id;
  if (!managerial && !isAssignee) {
    throw Forbidden('فقط مدیر پروژه یا مسئول تسک می‌تواند مرحله را ویرایش کند');
  }

  const data: Prisma.TaskStepUpdateInput = {};
  if (input.title !== undefined) data.title = input.title as string;
  if (input.description !== undefined) data.description = (input.description as string) ?? null;
  if (input.sortOrder !== undefined) data.sortOrder = input.sortOrder as number;
  if (input.dueDate !== undefined) data.dueDate = toDate(input.dueDate as string | null);

  if (input.isDone !== undefined) {
    const isDone = Boolean(input.isDone);
    data.isDone = isDone;
    data.completedAt = isDone ? new Date() : null;
    data.completedBy = isDone ? { connect: { id: user.id } } : { disconnect: true };
  }

  return prisma.taskStep.update({ where: { id: stepId }, data });
}

export async function deleteStep(taskId: string, stepId: string) {
  const step = await prisma.taskStep.findUnique({ where: { id: stepId } });
  if (!step || step.taskId !== taskId) throw NotFound('مرحله یافت نشد');
  await prisma.taskStep.delete({ where: { id: stepId } });
  return { deleted: true };
}
