import { Prisma } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { BadRequest, Forbidden, NotFound } from '../../lib/errors';
import {
  JALALI_MONTHS,
  addDays,
  gregorianToJalali,
  jalaliMonthLength,
  jalaliMonthRange,
  jalaliToGregorian,
  jalaliWeekday,
  monthKey,
  toJalaliString,
  todayJalali,
} from '../../lib/jalali';
import { fixedHolidaysForMonth } from '../../lib/iranHolidays';
import { canAccessProject, isManagerial, projectAccessWhere } from '../../lib/permissions';

const pad = (value: number) => String(value).padStart(2, '0');

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await fn(items[index]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

interface RemoteDay {
  is_holiday: boolean;
  events: {
    description: string;
    additional_description?: string;
    is_holiday: boolean;
    is_religious: boolean;
  }[];
}

async function fetchRemoteDay(jy: number, jm: number, jd: number): Promise<RemoteDay | null> {
  try {
    const response = await fetch(`${env.holidayApiBase}/jalali/${jy}/${jm}/${jd}`, {
      signal: AbortSignal.timeout(8000),
      headers: { accept: 'application/json' },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as RemoteDay;
    if (!data || !Array.isArray(data.events)) return null;
    return data;
  } catch {
    return null;
  }
}

/**
 * Downloads one Jalali month of occasions from holidayapi.ir, stores them in
 * the local cache and always layers the fixed solar holidays on top.
 */
export async function syncMonth(jy: number, jm: number) {
  const daysInMonth = jalaliMonthLength(jy, jm);
  const days = Array.from({ length: daysInMonth }, (_, index) => index + 1);

  const remote = await mapLimit(days, 5, (day) => fetchRemoteDay(jy, jm, day));
  const successCount = remote.filter(Boolean).length;

  const rows: {
    jalaliDate: string;
    gregorianDate: Date;
    title: string;
    additionalDescription: string | null;
    isHoliday: boolean;
    isReligious: boolean;
    source: string;
  }[] = [];
  const seen = new Set<string>();

  remote.forEach((dayData, index) => {
    if (!dayData) return;
    const day = index + 1;
    const jalaliDate = `${jy}-${pad(jm)}-${pad(day)}`;
    const gregorianDate = jalaliToGregorian(jy, jm, day);

    for (const event of dayData.events) {
      // Weekday rows are redundant: Friday is already treated as the weekend.
      if (event.description.trim() === 'جمعه') continue;
      const title = event.description.trim();
      if (!title) continue;
      const key = `${jalaliDate}|${title}`;
      if (seen.has(key)) continue;
      seen.add(key);

      rows.push({
        jalaliDate,
        gregorianDate,
        title,
        additionalDescription: event.additional_description || null,
        isHoliday: Boolean(event.is_holiday) || Boolean(dayData.is_holiday && event.is_holiday),
        isReligious: Boolean(event.is_religious),
        source: 'holidayapi.ir',
      });
    }
  });

  for (const holiday of fixedHolidaysForMonth(jy, jm)) {
    const key = `${holiday.jalaliDate}|${holiday.title}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({
      ...holiday,
      gregorianDate: jalaliToGregorian(jy, jm, Number(holiday.jalaliDate.slice(-2))),
      source: 'builtin',
    });
  }

  await prisma.$transaction([
    prisma.holidayEvent.deleteMany({
      where: { jalaliDate: { startsWith: `${jy}-${pad(jm)}-` } },
    }),
    ...(rows.length ? [prisma.holidayEvent.createMany({ data: rows })] : []),
    prisma.calendarSync.upsert({
      where: { monthKey: monthKey(jy, jm) },
      create: { monthKey: monthKey(jy, jm), dayCount: successCount },
      update: { dayCount: successCount, syncedAt: new Date() },
    }),
  ]);

  return {
    source: successCount > 0 ? ('network' as const) : ('builtin' as const),
    fetchedDays: successCount,
    holidayCount: rows.length,
  };
}

async function ensureMonth(jy: number, jm: number, refresh: boolean) {
  const key = monthKey(jy, jm);
  const sync = await prisma.calendarSync.findUnique({ where: { monthKey: key } });
  const stale =
    !sync || Date.now() - sync.syncedAt.getTime() > env.calendarSyncTtlHours * 60 * 60 * 1000;

  if (refresh || stale) {
    try {
      return await syncMonth(jy, jm);
    } catch (error) {
      console.warn('[calendar] sync failed', error);
      return { source: 'cache' as const, fetchedDays: 0, holidayCount: 0 };
    }
  }

  return { source: 'cache' as const, fetchedDays: sync.dayCount, holidayCount: 0 };
}

/* -------------------------------------------------------------------------- */
/* Events                                                                      */
/* -------------------------------------------------------------------------- */

function eventAccessWhere(user: { id: string; role: string }): Prisma.EventWhereInput {
  const ors: Prisma.EventWhereInput[] = [
    { visibility: 'ORGANIZATION' },
    { visibility: 'PRIVATE', ownerId: user.id },
  ];
  if (isManagerial(user.role)) {
    ors.push({ visibility: 'PROJECT' });
  } else {
    ors.push({ visibility: 'PROJECT', project: projectAccessWhere(user) });
  }
  return { OR: ors };
}

function parseEventDate(value: string): { date: Date; allDay: boolean } {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return { date: new Date(`${value}T00:00:00.000Z`), allDay: true };
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw BadRequest('تاریخ رویداد نامعتبر است');
  return { date, allDay: false };
}

const eventInclude = {
  owner: { select: { id: true, fullName: true } },
  project: { select: { id: true, name: true, code: true } },
} satisfies Prisma.EventInclude;

function serializeEvent(event: Prisma.EventGetPayload<{ include: typeof eventInclude }>) {
  return {
    ...event,
    startDateJalali: toJalaliString(event.startDate),
    endDateJalali: event.endDate ? toJalaliString(event.endDate) : null,
  };
}

export async function createEvent(
  user: { id: string; role: string },
  input: Record<string, unknown>,
) {
  const start = parseEventDate(input.startDate as string);
  const end = input.endDate ? parseEventDate(input.endDate as string) : null;

  if (end && end.date.getTime() < start.date.getTime()) {
    throw BadRequest('تاریخ پایان رویداد نمی‌تواند قبل از شروع باشد');
  }

  let projectId = (input.projectId as string | null | undefined) ?? null;
  let visibility = (input.visibility as string | undefined) ?? (projectId ? 'PROJECT' : 'ORGANIZATION');

  if (projectId) {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { members: { select: { userId: true } } },
    });
    if (!project) throw BadRequest('پروژه یافت نشد');
    if (!canAccessProject(user, project)) throw Forbidden('شما عضو این پروژه نیستید');
    if (visibility === 'PRIVATE') visibility = 'PROJECT';
    if (visibility === 'PROJECT' && !isManagerial(user.role) && !canAccessProject(user, project)) {
      throw Forbidden('شما عضو این پروژه نیستید');
    }
  } else if (visibility === 'PROJECT') {
    throw BadRequest('برای رویداد پروژه، پروژه را انتخاب کنید');
  }

  const event = await prisma.event.create({
    data: {
      title: input.title as string,
      description: (input.description as string) ?? null,
      startDate: start.date,
      endDate: end?.date ?? null,
      allDay: input.allDay === undefined ? start.allDay : Boolean(input.allDay),
      color: (input.color as string) ?? null,
      visibility,
      ownerId: user.id,
      projectId,
    },
    include: eventInclude,
  });

  return serializeEvent(event);
}

export async function listEvents(
  user: { id: string; role: string },
  query: { from?: string; to?: string; projectId?: string; skip: number; take: number },
) {
  const and: Prisma.EventWhereInput[] = [eventAccessWhere(user)];
  if (query.projectId) and.push({ projectId: query.projectId });
  if (query.from) and.push({ OR: [{ endDate: null, startDate: { gte: new Date(`${query.from}T00:00:00.000Z`) } }, { endDate: { gte: new Date(`${query.from}T00:00:00.000Z`) } }] });
  if (query.to) and.push({ startDate: { lte: new Date(`${query.to}T23:59:59.999Z`) } });

  const [items, total] = await Promise.all([
    prisma.event.findMany({
      where: { AND: and },
      include: eventInclude,
      orderBy: { startDate: 'asc' },
      skip: query.skip,
      take: query.take,
    }),
    prisma.event.count({ where: { AND: and } }),
  ]);

  return { items: items.map(serializeEvent), total };
}

export async function getEvent(user: { id: string; role: string }, eventId: string) {
  const event = await prisma.event.findUnique({ where: { id: eventId }, include: eventInclude });
  if (!event) throw NotFound('رویداد یافت نشد');
  if (event.visibility === 'PRIVATE' && event.ownerId !== user.id && user.role !== 'ADMIN') {
    throw Forbidden('این رویداد خصوصی است');
  }
  if (event.visibility === 'PROJECT' && event.projectId) {
    const project = await prisma.project.findUnique({
      where: { id: event.projectId },
      include: { members: { select: { userId: true } } },
    });
    if (!project || !canAccessProject(user, project)) throw Forbidden('شما عضو این پروژه نیستید');
  }
  return serializeEvent(event);
}

export async function updateEvent(
  user: { id: string; role: string },
  eventId: string,
  input: Record<string, unknown>,
) {
  const existing = await prisma.event.findUnique({ where: { id: eventId } });
  if (!existing) throw NotFound('رویداد یافت نشد');
  if (existing.ownerId !== user.id && user.role !== 'ADMIN') {
    throw Forbidden('فقط ایجادکننده رویداد می‌تواند آن را ویرایش کند');
  }

  const start = input.startDate ? parseEventDate(input.startDate as string) : null;
  const end =
    input.endDate === undefined
      ? undefined
      : input.endDate === null
        ? null
        : parseEventDate(input.endDate as string);

  const effectiveStart = start?.date ?? existing.startDate;
  const effectiveEnd = end === undefined ? existing.endDate : end?.date ?? null;
  if (effectiveEnd && effectiveEnd.getTime() < effectiveStart.getTime()) {
    throw BadRequest('تاریخ پایان رویداد نمی‌تواند قبل از شروع باشد');
  }

  const projectId =
    input.projectId === undefined ? existing.projectId : (input.projectId as string | null);
  let visibility = (input.visibility as string | undefined) ?? existing.visibility;
  if (projectId) {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { members: { select: { userId: true } } },
    });
    if (!project) throw BadRequest('پروژه یافت نشد');
    if (!canAccessProject(user, project)) throw Forbidden('شما عضو این پروژه نیستید');
    visibility = visibility === 'PRIVATE' ? 'PROJECT' : visibility;
  } else if (visibility === 'PROJECT') {
    visibility = 'ORGANIZATION';
  }

  const event = await prisma.event.update({
    where: { id: eventId },
    data: {
      title: input.title as string | undefined,
      description: input.description === undefined ? undefined : ((input.description as string) ?? null),
      startDate: start?.date,
      endDate: end === undefined ? undefined : (end?.date ?? null),
      allDay: input.allDay === undefined ? undefined : Boolean(input.allDay),
      color: input.color === undefined ? undefined : ((input.color as string) ?? null),
      visibility,
      projectId,
    },
    include: eventInclude,
  });

  return serializeEvent(event);
}

export async function deleteEvent(user: { id: string; role: string }, eventId: string) {
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) throw NotFound('رویداد یافت نشد');
  if (event.ownerId !== user.id && user.role !== 'ADMIN') {
    throw Forbidden('فقط ایجادکننده رویداد می‌تواند آن را حذف کند');
  }
  await prisma.event.delete({ where: { id: eventId } });
  return { deleted: true };
}

/* -------------------------------------------------------------------------- */
/* Month view                                                                  */
/* -------------------------------------------------------------------------- */

export async function getMonth(
  user: { id: string; role: string },
  jy: number,
  jm: number,
  refresh = false,
) {
  const syncResult = await ensureMonth(jy, jm, refresh);

  const daysInMonth = jalaliMonthLength(jy, jm);
  const { start, end } = jalaliMonthRange(jy, jm);
  const endExclusive = addDays(end, 1);

  const [holidays, events, projects, tasks] = await Promise.all([
    prisma.holidayEvent.findMany({
      where: { jalaliDate: { startsWith: `${jy}-${pad(jm)}-` } },
      orderBy: { title: 'asc' },
    }),
    prisma.event.findMany({
      where: {
        AND: [
          eventAccessWhere(user),
          { startDate: { lt: endExclusive } },
          { OR: [{ endDate: null }, { endDate: { gte: start } }] },
        ],
      },
      include: eventInclude,
      orderBy: { startDate: 'asc' },
    }),
    prisma.project.findMany({
      where: {
        AND: [
          projectAccessWhere(user),
          {
            OR: [
              { startDate: { gte: start, lt: endExclusive } },
              { endDate: { gte: start, lt: endExclusive } },
            ],
          },
        ],
      },
      select: { id: true, name: true, code: true, startDate: true, endDate: true, status: true },
    }),
    prisma.task.findMany({
      where: {
        AND: [
          { project: projectAccessWhere(user) },
          { dueDate: { gte: start, lt: endExclusive } },
        ],
      },
      select: {
        id: true,
        title: true,
        dueDate: true,
        status: true,
        progress: true,
        project: { select: { id: true, name: true, code: true } },
      },
    }),
  ]);

  const holidayByDate = new Map<string, typeof holidays>();
  for (const holiday of holidays) {
    const list = holidayByDate.get(holiday.jalaliDate) ?? [];
    list.push(holiday);
    holidayByDate.set(holiday.jalaliDate, list);
  }

  const days = Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;
    const date = jalaliToGregorian(jy, jm, day);
    const jalaliDate = `${jy}-${pad(jm)}-${pad(day)}`;
    const dayHolidays = holidayByDate.get(jalaliDate) ?? [];
    const weekday = jalaliWeekday(date);

    return {
      jalaliDate,
      gregorianDate: date.toISOString().slice(0, 10),
      day,
      weekday,
      isFriday: weekday === 6,
      isHoliday: weekday === 6 || dayHolidays.some((item) => item.isHoliday),
      holidays: dayHolidays.map((item) => ({
        id: item.id,
        title: item.title,
        additionalDescription: item.additionalDescription,
        isHoliday: item.isHoliday,
        isReligious: item.isReligious,
        source: item.source,
      })),
      events: [] as ReturnType<typeof serializeEvent>[],
      milestones: [] as {
        type: 'PROJECT_START' | 'PROJECT_END' | 'TASK_DUE';
        title: string;
        projectId: string;
        projectName: string;
        refId: string;
        status: string;
      }[],
    };
  });

  const dayIndex = new Map(days.map((day) => [day.jalaliDate, day]));

  for (const event of events) {
    const serialized = serializeEvent(event);
    const eventStart = event.startDate < start ? start : event.startDate;
    const eventEnd = event.endDate && event.endDate < endExclusive ? event.endDate : end;
    let cursor = new Date(
      Date.UTC(eventStart.getUTCFullYear(), eventStart.getUTCMonth(), eventStart.getUTCDate()),
    );
    while (cursor <= eventEnd) {
      const bucket = dayIndex.get(toJalaliString(cursor));
      if (bucket) bucket.events.push(serialized);
      cursor = addDays(cursor, 1);
    }
  }

  for (const project of projects) {
    if (project.startDate) {
      const bucket = dayIndex.get(toJalaliString(project.startDate));
      bucket?.milestones.push({
        type: 'PROJECT_START',
        title: `شروع پروژه ${project.name}`,
        projectId: project.id,
        projectName: project.name,
        refId: project.id,
        status: project.status,
      });
    }
    if (project.endDate) {
      const bucket = dayIndex.get(toJalaliString(project.endDate));
      bucket?.milestones.push({
        type: 'PROJECT_END',
        title: `پایان پروژه ${project.name}`,
        projectId: project.id,
        projectName: project.name,
        refId: project.id,
        status: project.status,
      });
    }
  }

  for (const task of tasks) {
    if (!task.dueDate) continue;
    const bucket = dayIndex.get(toJalaliString(task.dueDate));
    bucket?.milestones.push({
      type: 'TASK_DUE',
      title: `سررسید تسک: ${task.title}`,
      projectId: task.project.id,
      projectName: task.project.name,
      refId: task.id,
      status: task.status,
    });
  }

  const today = todayJalali();

  return {
    year: jy,
    month: jm,
    monthName: JALALI_MONTHS[jm - 1],
    daysInMonth,
    firstWeekday: jalaliWeekday(start),
    today: {
      jalali: `${today.jy}-${pad(today.jm)}-${pad(today.jd)}`,
      year: today.jy,
      month: today.jm,
      day: today.jd,
    },
    source: syncResult.source,
    fetchedDays: syncResult.fetchedDays,
    days,
    holidays: holidays.map((item) => ({
      ...item,
      gregorianDate: item.gregorianDate.toISOString().slice(0, 10),
    })),
    events: events.map(serializeEvent),
  };
}

export async function getHolidays(jy: number, jm: number) {
  await ensureMonth(jy, jm, false);
  const items = await prisma.holidayEvent.findMany({
    where: { jalaliDate: { startsWith: `${jy}-${pad(jm)}-` } },
    orderBy: [{ jalaliDate: 'asc' }, { title: 'asc' }],
  });
  return items;
}

export async function forceSync(jy: number, jm: number) {
  return syncMonth(jy, jm);
}

export function gregorianMonthForJalali(jy: number, jm: number) {
  const start = jalaliToGregorian(jy, jm, 1);
  const g = gregorianToJalali(start);
  return { ...g, start, daysInMonth: jalaliMonthLength(jy, jm) };
}
