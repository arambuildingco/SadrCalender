import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { addDays, toJalaliString, todayJalali, jalaliToGregorian } from '../src/lib/jalali';

const prisma = new PrismaClient();
const hash = (password: string) => bcrypt.hash(password, 10);

interface SeedUser {
  email: string;
  username: string;
  password: string;
  fullName: string;
  role: 'ADMIN' | 'MANAGER' | 'CLIENT';
  jobTitle: string;
  department: string;
  employeeCode: string;
  phone: string;
}

const USERS: SeedUser[] = [
  {
    email: 'admin@example.com',
    username: 'admin',
    password: 'Admin@123456',
    fullName: 'احمد صدر',
    role: 'ADMIN',
    jobTitle: 'مدیر سیستم',
    department: 'فناوری اطلاعات',
    employeeCode: 'EMP-001',
    phone: '09120000001',
  },
  {
    email: 'manager@example.com',
    username: 'manager',
    password: 'Manager@123456',
    fullName: 'مریم کریمی',
    role: 'MANAGER',
    jobTitle: 'مدیر پروژه',
    department: 'دفتر مدیریت پروژه',
    employeeCode: 'EMP-002',
    phone: '09120000002',
  },
  {
    email: 'client@example.com',
    username: 'client',
    password: 'Client@123456',
    fullName: 'شرکت توسعه پارس',
    role: 'CLIENT',
    jobTitle: 'کارفرما',
    department: 'کارفرما',
    employeeCode: 'CLI-001',
    phone: '02188000000',
  },
  {
    email: 'sara@example.com',
    username: 'sara',
    password: 'Staff@123456',
    fullName: 'سارا محمدی',
    role: 'CLIENT',
    jobTitle: 'کارشناس تحلیل',
    department: 'فناوری اطلاعات',
    employeeCode: 'EMP-003',
    phone: '09120000003',
  },
  {
    email: 'reza@example.com',
    username: 'reza',
    password: 'Staff@123456',
    fullName: 'رضا احمدی',
    role: 'CLIENT',
    jobTitle: 'برنامه‌نویس',
    department: 'فناوری اطلاعات',
    employeeCode: 'EMP-004',
    phone: '09120000004',
  },
];

async function main() {
  const seeded = new Map<string, string>();

  for (const user of USERS) {
    const record = await prisma.user.upsert({
      where: { email: user.email },
      update: {
        fullName: user.fullName,
        role: user.role,
        jobTitle: user.jobTitle,
        department: user.department,
        employeeCode: user.employeeCode,
        phone: user.phone,
        isActive: true,
      },
      create: {
        email: user.email,
        username: user.username,
        passwordHash: await hash(user.password),
        fullName: user.fullName,
        role: user.role,
        jobTitle: user.jobTitle,
        department: user.department,
        employeeCode: user.employeeCode,
        phone: user.phone,
        hireDate: new Date('2023-09-23T00:00:00.000Z'),
        isActive: true,
      },
    });
    seeded.set(user.username, record.id);
  }

  const existingProject = await prisma.project.findUnique({ where: { code: 'PRJ-1404' } });
  if (existingProject) {
    console.log('Demo project already exists, skipping project seed.');
  } else {
    const today = todayJalali();
    const startDate = jalaliToGregorian(today.jy, today.jm, Math.min(today.jd, 10));
    const endDate = jalaliToGregorian(today.jy, today.jm + 1 > 12 ? 12 : today.jm + 1, 25);

    const project = await prisma.project.create({
      data: {
        code: 'PRJ-1404',
        name: 'استقرار سامانه گزارش روزانه',
        description:
          'طراحی و استقرار سامانه یکپارچه ثبت گزارش‌های روزانه، مدیریت پروژه و تقویم شمسی برای سازمان.',
        status: 'ACTIVE',
        priority: 'HIGH',
        startDate,
        endDate,
        budget: 850_000_000,
        location: 'تهران',
        clientId: seeded.get('client'),
        createdById: seeded.get('manager')!,
        members: {
          create: [
            { userId: seeded.get('manager')!, roleOnProject: 'MANAGER' },
            { userId: seeded.get('sara')!, roleOnProject: 'MEMBER' },
            { userId: seeded.get('reza')!, roleOnProject: 'MEMBER' },
            { userId: seeded.get('client')!, roleOnProject: 'CLIENT' },
          ],
        },
      },
    });

    const designTask = await prisma.task.create({
      data: {
        projectId: project.id,
        createdById: seeded.get('manager')!,
        assigneeId: seeded.get('sara')!,
        title: 'طراحی مدل داده و ساختار API',
        description: 'طراحی جداول، روابط و مستندسازی قراردادهای REST برای اپلیکیشن موبایل.',
        status: 'DONE',
        priority: 'HIGH',
        progress: 100,
        startDate,
        dueDate: addDays(startDate, 7),
        sortOrder: 1,
        steps: {
          create: [
            { title: 'تحلیل نیازمندی‌ها', isDone: true, sortOrder: 1, completedAt: new Date(), completedById: seeded.get('sara') },
            { title: 'طراحی ERD', isDone: true, sortOrder: 2, completedAt: new Date(), completedById: seeded.get('sara') },
            { title: 'مستندسازی API', isDone: true, sortOrder: 3, completedAt: new Date(), completedById: seeded.get('sara') },
          ],
        },
      },
    });

    const uiTask = await prisma.task.create({
      data: {
        projectId: project.id,
        createdById: seeded.get('manager')!,
        assigneeId: seeded.get('sara')!,
        title: 'پیاده‌سازی رابط کاربری تقویم شمسی',
        description: 'نمایش ماهانه تقویم، مناسبت‌های روز و رویدادهای کاربران.',
        status: 'IN_PROGRESS',
        priority: 'HIGH',
        progress: 55,
        startDate: addDays(startDate, 3),
        dueDate: addDays(startDate, 14),
        sortOrder: 2,
        steps: {
          create: [
            { title: 'طراحی گرید ماهانه', isDone: true, sortOrder: 1, completedAt: new Date(), completedById: seeded.get('sara') },
            { title: 'اتصال به سرویس مناسبت‌ها', isDone: false, sortOrder: 2 },
            { title: 'نمایش رویدادهای پروژه', isDone: false, sortOrder: 3 },
          ],
        },
      },
    });

    const deployTask = await prisma.task.create({
      data: {
        projectId: project.id,
        createdById: seeded.get('manager')!,
        assigneeId: seeded.get('reza')!,
        title: 'راه‌اندازی محیط تولید و پشتیبان‌گیری',
        status: 'TODO',
        priority: 'MEDIUM',
        progress: 0,
        dueDate: addDays(endDate, -3),
        sortOrder: 3,
        steps: {
          create: [
            { title: 'تنظیم سرور', isDone: false, sortOrder: 1 },
            { title: 'پیکربندی نسخه پشتیبان', isDone: false, sortOrder: 2 },
          ],
        },
      },
    });

    const yesterday = addDays(new Date(), -1);
    const todayDate = new Date();

    await prisma.dailyReport.create({
      data: {
        authorId: seeded.get('sara')!,
        reportDate: yesterday,
        title: 'پیشرفت پیاده‌سازی تقویم',
        content:
          'گرید ماهانه تقویم شمسی پیاده‌سازی شد و مناسبت‌ها از سرویس خارجی دریافت و کش شدند. فردا اتصال رویدادها به API انجام می‌شود.',
        hoursWorked: 7.5,
        progress: 55,
        visibility: 'SHARED',
        projectId: project.id,
        taskId: uiTask.id,
      },
    });

    await prisma.dailyReport.create({
      data: {
        authorId: seeded.get('manager')!,
        reportDate: todayDate,
        title: 'هماهنگی هفتگی تیم',
        content:
          'جلسه هماهنگی برگزار شد. تحویل فاز اول API تایید شد و مقرر شد تست‌های یکپارچه تا پایان هفته تکمیل شوند.',
        hoursWorked: 4,
        visibility: 'SHARED',
        projectId: project.id,
        taskId: designTask.id,
      },
    });

    await prisma.dailyReport.create({
      data: {
        authorId: seeded.get('reza')!,
        reportDate: todayDate,
        title: 'یادداشت روزانه',
        content: 'بررسی مستندات استقرار و آماده‌سازی چک‌لیست راه‌اندازی سرور.',
        hoursWorked: 6,
        visibility: 'PRIVATE',
      },
    });

    await prisma.event.create({
      data: {
        title: 'بازبینی فاز اول پروژه',
        description: 'جلسه ارائه دستاوردهای فاز اول به کارفرما',
        startDate: addDays(new Date(), 3),
        allDay: true,
        color: '#6366f1',
        visibility: 'PROJECT',
        ownerId: seeded.get('manager')!,
        projectId: project.id,
      },
    });

    console.log('Demo project, tasks, steps and reports created.');
  }

  console.log('\nSeed complete. Demo accounts:');
  for (const user of USERS) {
    console.log(`  ${user.role.padEnd(7)} ${user.username.padEnd(8)} / ${user.password}`);
  }
  console.log(`\nToday (Jalali): ${toJalaliString(new Date())}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
