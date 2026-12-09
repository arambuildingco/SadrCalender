import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { BadRequest, Conflict, Forbidden, NotFound } from '../../lib/errors';
import { canAccessProject, projectAccessWhere } from '../../lib/permissions';

export const projectMemberInclude = {
  user: {
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      jobTitle: true,
      department: true,
      avatarUrl: true,
    },
  },
} as const;

const projectInclude = {
  client: { select: { id: true, fullName: true, email: true } },
  createdBy: { select: { id: true, fullName: true } },
  members: { include: projectMemberInclude },
  _count: { select: { tasks: true, members: true, reports: true } },
} satisfies Prisma.ProjectInclude;

const projectListInclude = {
  ...projectInclude,
  tasks: { select: { id: true, status: true, progress: true } },
} satisfies Prisma.ProjectInclude;

type ProjectWithTasks = Prisma.ProjectGetPayload<{ include: typeof projectListInclude }>;
type ProjectBase = Prisma.ProjectGetPayload<{ include: typeof projectInclude }>;

function derivedProgress(project: ProjectBase & { tasks?: { status: string; progress: number }[] }) {
  if (!project.tasks || project.tasks.length === 0) return project.progress;
  const total = project.tasks.reduce((sum, task) => {
    if (task.status === 'DONE') return sum + 100;
    return sum + task.progress;
  }, 0);
  return Math.round(total / project.tasks.length);
}

function serializeProject<T extends ProjectBase & { tasks?: { status: string; progress: number }[] }>(
  project: T,
) {
  return { ...project, progress: derivedProgress(project) };
}

function toDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return new Date(`${value}T00:00:00.000Z`);
}

function assertDateOrder(start: Date | null | undefined, end: Date | null | undefined) {
  if (start && end && end.getTime() < start.getTime()) {
    throw BadRequest('تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد');
  }
}

export async function listProjects(
  user: { id: string; role: string },
  query: { q?: string; status?: string; priority?: string; clientId?: string; skip: number; take: number },
) {
  const where: Prisma.ProjectWhereInput = { ...projectAccessWhere(user) };
  if (query.status) where.status = query.status;
  if (query.priority) where.priority = query.priority;
  if (query.clientId) where.clientId = query.clientId;
  if (query.q) {
    where.AND = [
      {
        OR: [
          { name: { contains: query.q } },
          { code: { contains: query.q } },
          { description: { contains: query.q } },
        ],
      },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.project.findMany({
      where,
      include: projectListInclude,
      orderBy: { createdAt: 'desc' },
      skip: query.skip,
      take: query.take,
    }),
    prisma.project.count({ where }),
  ]);

  return { items: items.map((item) => serializeProject(item as ProjectWithTasks)), total };
}

export async function getProject(user: { id: string; role: string }, projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      ...projectListInclude,
      tasks: {
        include: {
          assignee: { select: { id: true, fullName: true, avatarUrl: true } },
          steps: { orderBy: { sortOrder: 'asc' } },
          _count: { select: { reports: true, subtasks: true } },
        },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      },
    },
  });
  if (!project) throw NotFound('پروژه یافت نشد');
  if (!canAccessProject(user, project)) throw Forbidden('شما عضو این پروژه نیستید');

  return serializeProject(project);
}

export async function createProject(userId: string, input: Record<string, unknown>) {
  const startDate = toDate(input.startDate as string | null | undefined);
  const endDate = toDate(input.endDate as string | null | undefined);
  assertDateOrder(startDate, endDate);

  let code = (input.code as string | undefined)?.toUpperCase();
  if (code) {
    const dup = await prisma.project.findUnique({ where: { code }, select: { id: true } });
    if (dup) throw Conflict('پروژه‌ای با این کد وجود دارد');
  } else {
    do {
      code = `PRJ-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    } while (await prisma.project.findUnique({ where: { code }, select: { id: true } }));
  }

  if (input.clientId) {
    const client = await prisma.user.findUnique({ where: { id: input.clientId as string } });
    if (!client) throw BadRequest('کارفرمای انتخاب‌شده یافت نشد');
  }

  const members = (input.members as { userId: string; roleOnProject: string }[] | undefined) ?? [];
  const memberData = [{ userId, roleOnProject: 'MANAGER' }];
  for (const member of members) {
    if (!memberData.some((item) => item.userId === member.userId)) memberData.push(member);
  }

  const project = await prisma.project.create({
    data: {
      code: code!,
      name: input.name as string,
      description: (input.description as string) ?? null,
      status: (input.status as string) ?? 'ACTIVE',
      priority: (input.priority as string) ?? 'MEDIUM',
      startDate,
      endDate,
      budget: input.budget === undefined ? undefined : (input.budget as number | null),
      location: (input.location as string) ?? null,
      clientId: (input.clientId as string) ?? null,
      progress: (input.progress as number) ?? 0,
      createdById: userId,
      members: { create: memberData },
    },
    include: projectInclude,
  });

  return serializeProject(project);
}

export async function updateProject(
  user: { id: string; role: string },
  projectId: string,
  input: Record<string, unknown>,
) {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) throw NotFound('پروژه یافت نشد');
  if (!canAccessProject(user, { ...project, members: [] })) throw Forbidden();

  const startDate = toDate(input.startDate as string | null | undefined);
  const endDate = toDate(input.endDate as string | null | undefined);
  assertDateOrder(
    startDate === undefined ? project.startDate : startDate,
    endDate === undefined ? project.endDate : endDate,
  );

  if (input.code) {
    const code = String(input.code).toUpperCase();
    const dup = await prisma.project.findFirst({
      where: { code, id: { not: projectId } },
      select: { id: true },
    });
    if (dup) throw Conflict('پروژه‌ای با این کد وجود دارد');
  }

  const data: Prisma.ProjectUpdateInput = {};
  const fields = [
    'name',
    'description',
    'status',
    'priority',
    'budget',
    'location',
    'progress',
  ] as const;
  for (const field of fields) {
    if (input[field] !== undefined) (data as Record<string, unknown>)[field] = input[field];
  }
  if (input.code !== undefined) data.code = String(input.code).toUpperCase();
  if (startDate !== undefined) data.startDate = startDate;
  if (endDate !== undefined) data.endDate = endDate;
  if (input.clientId !== undefined) {
    data.client = input.clientId ? { connect: { id: input.clientId as string } } : { disconnect: true };
  }

  const updated = await prisma.project.update({
    where: { id: projectId },
    data,
    include: projectListInclude,
  });
  return serializeProject(updated as ProjectWithTasks);
}

export async function deleteProject(projectId: string) {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) throw NotFound('پروژه یافت نشد');
  await prisma.project.delete({ where: { id: projectId } });
  return { deleted: true };
}

export async function addMember(projectId: string, userId: string, roleOnProject: string) {
  const [project, user] = await Promise.all([
    prisma.project.findUnique({ where: { id: projectId } }),
    prisma.user.findUnique({ where: { id: userId } }),
  ]);
  if (!project) throw NotFound('پروژه یافت نشد');
  if (!user) throw NotFound('کاربر یافت نشد');

  return prisma.projectMember.upsert({
    where: { projectId_userId: { projectId, userId } },
    update: { roleOnProject },
    create: { projectId, userId, roleOnProject },
    include: projectMemberInclude,
  });
}

export async function removeMember(projectId: string, userId: string) {
  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
  });
  if (!membership) throw NotFound('این کاربر عضو پروژه نیست');
  await prisma.projectMember.delete({ where: { id: membership.id } });
  return { removed: true };
}

export async function recalculateProjectProgress(projectId: string) {
  const tasks = await prisma.task.findMany({
    where: { projectId },
    select: { status: true, progress: true },
  });
  if (tasks.length === 0) return;
  const total = tasks.reduce(
    (sum, task) => sum + (task.status === 'DONE' ? 100 : task.progress),
    0,
  );
  await prisma.project.update({
    where: { id: projectId },
    data: { progress: Math.round(total / tasks.length) },
  });
}
