import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { BadRequest, Conflict, Forbidden, NotFound } from '../../lib/errors';
import { hashPassword, userPublicSelect, verifyPassword } from '../../lib/security';
import { revokeAllUserTokens } from '../../lib/security';

function toDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return new Date(`${value}T00:00:00.000Z`);
}

export async function listUsers(query: {
  q?: string;
  role?: string;
  isActive?: string;
  skip: number;
  take: number;
}) {
  const where: Prisma.UserWhereInput = {};
  if (query.role) where.role = query.role;
  if (query.isActive) where.isActive = query.isActive === 'true';
  if (query.q) {
    where.OR = [
      { fullName: { contains: query.q } },
      { email: { contains: query.q } },
      { username: { contains: query.q } },
      { employeeCode: { contains: query.q } },
      { jobTitle: { contains: query.q } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        ...userPublicSelect,
        _count: { select: { reports: true, memberships: true, tasksAssigned: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: query.skip,
      take: query.take,
    }),
    prisma.user.count({ where }),
  ]);

  return { items, total };
}

export async function getUser(id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      ...userPublicSelect,
      memberships: {
        include: { project: { select: { id: true, name: true, code: true, status: true } } },
      },
      _count: { select: { reports: true, tasksAssigned: true } },
    },
  });
  if (!user) throw NotFound('کاربر یافت نشد');
  return user;
}

export async function createUser(input: Record<string, unknown>) {
  const email = String(input.email).trim().toLowerCase();
  const username = String(input.username).trim().toLowerCase();

  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { username }] },
    select: { email: true },
  });
  if (existing) {
    throw Conflict(existing.email === email ? 'این ایمیل قبلاً ثبت شده است' : 'این نام کاربری قبلاً ثبت شده است');
  }

  return prisma.user.create({
    data: {
      email,
      username,
      passwordHash: await hashPassword(String(input.password)),
      fullName: String(input.fullName),
      role: (input.role as string) ?? 'CLIENT',
      phone: (input.phone as string) ?? null,
      nationalId: (input.nationalId as string) ?? null,
      employeeCode: (input.employeeCode as string) ?? null,
      jobTitle: (input.jobTitle as string) ?? null,
      department: (input.department as string) ?? null,
      hireDate: toDate(input.hireDate as string | null | undefined),
      birthDate: toDate(input.birthDate as string | null | undefined),
      address: (input.address as string) ?? null,
      avatarUrl: (input.avatarUrl as string) ?? null,
    },
    select: userPublicSelect,
  });
}

const SELF_EDITABLE = ['fullName', 'phone', 'birthDate', 'address', 'avatarUrl'] as const;
const ADMIN_EDITABLE = [
  'fullName',
  'phone',
  'nationalId',
  'employeeCode',
  'jobTitle',
  'department',
  'hireDate',
  'birthDate',
  'address',
  'avatarUrl',
  'email',
  'username',
  'isActive',
] as const;

export async function updateUser(
  actor: { id: string; role: string },
  targetId: string,
  input: Record<string, unknown>,
) {
  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) throw NotFound('کاربر یافت نشد');

  const isSelf = actor.id === targetId;
  if (actor.role !== 'ADMIN' && !isSelf) throw Forbidden();

  const allowed = actor.role === 'ADMIN' ? ADMIN_EDITABLE : SELF_EDITABLE;
  const data: Record<string, unknown> = {};
  for (const key of allowed) {
    if (input[key] === undefined) continue;
    if (key === 'hireDate' || key === 'birthDate') {
      data[key] = toDate(input[key] as string | null);
    } else if (key === 'email' || key === 'username') {
      data[key] = String(input[key]).trim().toLowerCase();
    } else {
      data[key] = input[key];
    }
  }

  if (Object.keys(data).length === 0) throw BadRequest('هیچ فیلدی برای ویرایش ارسال نشده است');

  if (data.email || data.username) {
    const clash = await prisma.user.findFirst({
      where: {
        id: { not: targetId },
        OR: [
          ...(data.email ? [{ email: data.email as string }] : []),
          ...(data.username ? [{ username: data.username as string }] : []),
        ],
      },
      select: { email: true },
    });
    if (clash) throw Conflict(clash.email === (data.email as string) ? 'این ایمیل قبلاً ثبت شده است' : 'این نام کاربری قبلاً ثبت شده است');
  }

  if (data.isActive === false && actor.id === targetId) {
    throw BadRequest('نمی‌توانید حساب خودتان را غیرفعال کنید');
  }
  if (data.isActive === false) await revokeAllUserTokens(targetId);

  return prisma.user.update({ where: { id: targetId }, data, select: userPublicSelect });
}

export async function updateRole(actorId: string, targetId: string, role: string) {
  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) throw NotFound('کاربر یافت نشد');

  if (target.role === 'ADMIN' && role !== 'ADMIN' && target.isActive) {
    const admins = await prisma.user.count({ where: { role: 'ADMIN', isActive: true } });
    if (admins <= 1) throw BadRequest('حداقل یک مدیر سیستم فعال باید باقی بماند');
  }

  if (actorId === targetId && role !== 'ADMIN') {
    throw BadRequest('نمی‌توانید نقش مدیریتی خودتان را حذف کنید');
  }

  return prisma.user.update({ where: { id: targetId }, data: { role }, select: userPublicSelect });
}

export async function changePassword(
  actor: { id: string; role: string },
  targetId: string,
  currentPassword: string | undefined,
  newPassword: string,
) {
  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) throw NotFound('کاربر یافت نشد');

  if (actor.id !== targetId) {
    if (actor.role !== 'ADMIN') throw Forbidden();
  } else {
    if (!currentPassword) throw BadRequest('رمز عبور فعلی را وارد کنید');
    const valid = await verifyPassword(currentPassword, target.passwordHash);
    if (!valid) throw BadRequest('رمز عبور فعلی اشتباه است');
  }

  await prisma.user.update({
    where: { id: targetId },
    data: { passwordHash: await hashPassword(newPassword) },
  });
  await revokeAllUserTokens(targetId);
  return { updated: true };
}

export async function deactivateUser(actorId: string, targetId: string) {
  if (actorId === targetId) throw BadRequest('نمی‌توانید حساب خودتان را غیرفعال کنید');
  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) throw NotFound('کاربر یافت نشد');

  if (target.role === 'ADMIN') {
    const admins = await prisma.user.count({ where: { role: 'ADMIN', isActive: true } });
    if (admins <= 1) throw BadRequest('حداقل یک مدیر سیستم فعال باید باقی بماند');
  }

  await prisma.user.update({ where: { id: targetId }, data: { isActive: false } });
  await revokeAllUserTokens(targetId);
  return { deactivated: true };
}
