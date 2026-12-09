import { prisma } from '../../lib/prisma';
import { addDays, jalaliMonthRange, startOfUtcDay, toJalaliString, todayJalali } from '../../lib/jalali';
import { projectAccessWhere } from '../../lib/permissions';
import { reportAccessWhere } from '../reports/reports.service';

export async function getDashboard(user: { id: string; role: string }) {
  const today = todayJalali();
  const { start: monthStart } = jalaliMonthRange(today.jy, today.jm);
  const now = new Date();
  const todayStart = startOfUtcDay(now);
  const inTwoWeeks = addDays(todayStart, 14);
  const lastSevenDays = addDays(todayStart, -6);

  const taskScope = { project: projectAccessWhere(user) };

  const [
    projectGroups,
    taskTotal,
    taskOpen,
    taskOverdue,
    myTasks,
    myReportsToday,
    myHoursThisMonth,
    recentReports,
    reportTotal,
    userGroups,
    upcomingProjects,
    upcomingTasks,
    weeklyReports,
    eventCount,
  ] = await Promise.all([
    prisma.project.groupBy({ by: ['status'], where: projectAccessWhere(user), _count: { _all: true } }),
    prisma.task.count({ where: taskScope }),
    prisma.task.count({ where: { AND: [taskScope, { status: { notIn: ['DONE', 'CANCELLED'] } }] } }),
    prisma.task.count({
      where: {
        AND: [
          taskScope,
          { status: { notIn: ['DONE', 'CANCELLED'] } },
          { dueDate: { lt: todayStart } },
        ],
      },
    }),
    prisma.task.findMany({
      where: {
        assigneeId: user.id,
        status: { notIn: ['DONE', 'CANCELLED'] },
      },
      select: {
        id: true,
        title: true,
        status: true,
        dueDate: true,
        progress: true,
        project: { select: { id: true, name: true, code: true } },
      },
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
      take: 6,
    }),
    prisma.dailyReport.count({
      where: { authorId: user.id, reportDate: todayStart },
    }),
    prisma.dailyReport.aggregate({
      where: { authorId: user.id, reportDate: { gte: monthStart } },
      _sum: { hoursWorked: true },
    }),
    prisma.dailyReport.findMany({
      where: reportAccessWhere(user),
      include: {
        author: { select: { id: true, fullName: true, avatarUrl: true } },
        project: { select: { id: true, name: true, code: true } },
        task: { select: { id: true, title: true } },
        _count: { select: { attachments: true } },
      },
      orderBy: [{ reportDate: 'desc' }, { createdAt: 'desc' }],
      take: 5,
    }),
    prisma.dailyReport.count({ where: reportAccessWhere(user) }),
    prisma.user.groupBy({
      by: ['role'],
      where: { isActive: true },
      _count: { _all: true },
    }),
    prisma.project.findMany({
      where: {
        AND: [
          projectAccessWhere(user),
          { endDate: { gte: todayStart, lte: inTwoWeeks } },
          { status: { notIn: ['COMPLETED', 'CANCELLED'] } },
        ],
      },
      select: { id: true, name: true, code: true, endDate: true, progress: true },
      orderBy: { endDate: 'asc' },
      take: 5,
    }),
    prisma.task.findMany({
      where: {
        AND: [
          taskScope,
          { dueDate: { gte: todayStart, lte: inTwoWeeks } },
          { status: { notIn: ['DONE', 'CANCELLED'] } },
        ],
      },
      select: {
        id: true,
        title: true,
        dueDate: true,
        status: true,
        project: { select: { id: true, name: true } },
      },
      orderBy: { dueDate: 'asc' },
      take: 6,
    }),
    prisma.dailyReport.findMany({
      where: { authorId: user.id, reportDate: { gte: lastSevenDays } },
      select: { reportDate: true, hoursWorked: true },
    }),
    prisma.event.count({
      where: {
        AND: [
          { startDate: { gte: todayStart, lte: inTwoWeeks } },
          {
            OR: [
              { visibility: 'ORGANIZATION' },
              { visibility: 'PRIVATE', ownerId: user.id },
              { visibility: 'PROJECT', project: projectAccessWhere(user) },
            ],
          },
        ],
      },
    }),
  ]);

  const projectsByStatus = Object.fromEntries(
    projectGroups.map((group) => [group.status, group._count._all]),
  );

  const weekBuckets = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(lastSevenDays, index);
    return { date, key: toJalaliString(date), reports: 0, hours: 0 };
  });
  for (const report of weeklyReports) {
    const bucket = weekBuckets.find((item) => item.date.getTime() === report.reportDate.getTime());
    if (bucket) {
      bucket.reports += 1;
      bucket.hours += report.hoursWorked ?? 0;
    }
  }

  return {
    today: {
      jalali: `${today.jy}-${String(today.jm).padStart(2, '0')}-${String(today.jd).padStart(2, '0')}`,
      year: today.jy,
      month: today.jm,
      day: today.jd,
    },
    projects: {
      total: projectGroups.reduce((sum, group) => sum + group._count._all, 0),
      byStatus: projectsByStatus,
    },
    tasks: { total: taskTotal, open: taskOpen, overdue: taskOverdue },
    reports: { visible: reportTotal, mineToday: myReportsToday, myHoursThisMonth: myHoursThisMonth._sum.hoursWorked ?? 0 },
    people:
      user.role === 'ADMIN' || user.role === 'MANAGER'
        ? Object.fromEntries(userGroups.map((group) => [group.role, group._count._all]))
        : null,
    myTasks: myTasks.map((task) => ({ ...task, dueDateJalali: task.dueDate ? toJalaliString(task.dueDate) : null })),
    recentReports: recentReports.map((report) => ({
      ...report,
      reportDateJalali: toJalaliString(report.reportDate),
    })),
    upcoming: {
      projectDeadlines: upcomingProjects.map((project) => ({
        ...project,
        endDateJalali: project.endDate ? toJalaliString(project.endDate) : null,
      })),
      taskDeadlines: upcomingTasks.map((task) => ({
        ...task,
        dueDateJalali: task.dueDate ? toJalaliString(task.dueDate) : null,
      })),
      eventCount,
    },
    weekly: weekBuckets.map((bucket) => ({
      date: bucket.date.toISOString().slice(0, 10),
      jalaliDate: bucket.key,
      reports: bucket.reports,
      hours: Math.round(bucket.hours * 10) / 10,
    })),
  };
}
