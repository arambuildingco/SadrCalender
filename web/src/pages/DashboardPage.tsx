import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, Badge, EmptyState, Loading, Progress } from '../components/ui';
import {
  AlertIcon,
  ChartIcon,
  ClockIcon,
  FolderIcon,
  ReportIcon,
  TaskIcon,
} from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { useLoader } from '../hooks/useLoader';
import { api } from '../lib/api';
import {
  PRIORITY_LABELS,
  PROJECT_STATUS_LABELS,
  TASK_STATUS_LABELS,
  TASK_STATUS_TONES,
  formatNumber,
} from '../lib/format';
import { formatJalali, formatJalaliLong, toFa } from '../lib/jalali';
import type { DashboardData, ProjectStatus } from '../lib/types';

function Stat({
  icon,
  label,
  value,
  hint,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="card stat-card">
      <div className="stat-icon">{icon}</div>
      <div className="stat-label">{label}</div>
      <div className="stat-value num">{value}</div>
      {hint ? <div className="stat-hint">{hint}</div> : null}
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const { data, error, loading } = useLoader<DashboardData>(() => api<DashboardData>('/api/dashboard'), []);

  if (loading) return <Loading />;
  if (error) return <div className="form-error">{error}</div>;
  if (!data) return null;

  const maxHours = Math.max(1, ...data.weekly.map((day) => day.hours));
  const openStatuses = (Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).filter(
    (status) => data.projects.byStatus[status],
  );

  return (
    <div className="stack">
      <div className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <div className="page-title">سلام {user?.fullName.split(' ')[0]} 👋</div>
          <div className="page-desc">امروز {formatJalaliLong(new Date().toISOString())}</div>
        </div>
        <Link to="/reports" className="btn btn-primary">
          <ReportIcon width={16} height={16} /> ثبت گزارش روز
        </Link>
      </div>

      <div className="grid grid-stats">
        <Stat
          icon={<FolderIcon />}
          label="پروژه‌های در دسترس"
          value={toFa(data.projects.total)}
          hint={`${toFa(data.projects.byStatus.ACTIVE ?? 0)} پروژه در جریان`}
        />
        <Stat
          icon={<TaskIcon />}
          label="تسک‌های باز"
          value={toFa(data.tasks.open)}
          hint={`از ${toFa(data.tasks.total)} تسک`}
        />
        <Stat
          icon={<AlertIcon />}
          label="تسک‌های عقب‌افتاده"
          value={toFa(data.tasks.overdue)}
          hint="سررسید گذشته، انجام‌نشده"
        />
        <Stat
          icon={<ClockIcon />}
          label="ساعت کاری این ماه"
          value={toFa(formatNumber(data.reports.myHoursThisMonth))}
          hint={`${toFa(data.reports.mineToday)} گزارش امروز`}
        />
        {data.people ? (
          <Stat
            icon={<ChartIcon />}
            label="کاربران فعال"
            value={toFa(Object.values(data.people).reduce((sum, count) => sum + count, 0))}
            hint={`${toFa(data.people.ADMIN ?? 0)} مدیر، ${toFa(data.people.MANAGER ?? 0)} مدیر پروژه`}
          />
        ) : null}
      </div>

      <div className="grid grid-2">
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h3>گزارش‌های اخیر تیم</h3>
              <Link to="/reports" className="link-btn">
                همه گزارش‌ها
              </Link>
            </div>
            {data.recentReports.length === 0 ? (
              <EmptyState title="هنوز گزارشی ثبت نشده است" description="اولین گزارش روز را ثبت کنید" />
            ) : (
              <div>
                {data.recentReports.map((report) => (
                  <div key={report.id} className="list-item">
                    <Avatar name={report.author.fullName} url={report.author.avatarUrl} size="sm" />
                    <div className="flex-1">
                      <div className="row" style={{ gap: 8 }}>
                        <span className="strong small truncate">{report.title}</span>
                        {report.project ? (
                          <Badge tone="blue">{report.project.code}</Badge>
                        ) : (
                          <Badge tone="slate">روزانه</Badge>
                        )}
                      </div>
                      <div className="meta-row tiny">
                        <span>{report.author.fullName}</span>
                        <span>{formatJalali(report.reportDate)}</span>
                        {report._count.attachments > 0 ? (
                          <span>{toFa(report._count.attachments)} پیوست</span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-head">
              <h3>فعالیت هفت روز گذشته</h3>
              <span className="tiny muted">ساعت کار ثبت‌شده</span>
            </div>
            <div className="card-body">
              <div className="row" style={{ alignItems: 'flex-end', gap: 10, height: 140 }}>
                {data.weekly.map((day) => (
                  <div key={day.date} className="flex-1" style={{ textAlign: 'center' }}>
                    <div
                      title={`${formatJalali(day.date)} — ${toFa(day.hours)} ساعت`}
                      style={{
                        height: `${Math.max(6, (day.hours / maxHours) * 100)}px`,
                        background: day.hours > 0 ? 'linear-gradient(180deg,#8b5cf6,#6366f1)' : '#e2e8f0',
                        borderRadius: 8,
                        transition: 'height .2s',
                      }}
                    />
                    <div className="tiny muted" style={{ marginTop: 6 }}>
                      {formatJalali(day.date).split(' ')[0]}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h3>تسک‌های من</h3>
              <Link to="/tasks" className="link-btn">
                همه
              </Link>
            </div>
            {data.myTasks.length === 0 ? (
              <EmptyState title="تسک بازی ندارید" description="همه کارها انجام شده است" icon={<TaskIcon />} />
            ) : (
              <div>
                {data.myTasks.map((task) => (
                  <Link key={task.id} to={`/tasks/${task.id}`} className="list-item" style={{ color: 'inherit' }}>
                    <div className="flex-1">
                      <div className="small strong truncate">{task.title}</div>
                      <div className="meta-row tiny">
                        <span>{task.project.name}</span>
                        {task.dueDateJalali ? <span>سررسید {formatJalali(task.dueDate)}</span> : null}
                      </div>
                      <div style={{ marginTop: 6 }}>
                        <Progress value={task.progress} />
                      </div>
                    </div>
                    <Badge tone={TASK_STATUS_TONES[task.status]}>{TASK_STATUS_LABELS[task.status]}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-head">
              <h3>سررسیدهای نزدیک</h3>
              <span className="tiny muted">{toFa(data.upcoming.eventCount)} رویداد تقویم</span>
            </div>
            <div className="card-body stack" style={{ gap: 14 }}>
              {data.upcoming.projectDeadlines.length === 0 &&
              data.upcoming.taskDeadlines.length === 0 ? (
                <div className="muted small">در دو هفته آینده سررسیدی ثبت نشده است.</div>
              ) : null}

              {data.upcoming.projectDeadlines.map((project) => (
                <Link key={project.id} to={`/projects/${project.id}`} style={{ color: 'inherit' }}>
                  <div className="row-between">
                    <span className="small strong truncate">{project.name}</span>
                    <Badge tone="amber">پایان پروژه</Badge>
                  </div>
                  <div className="meta-row tiny">
                    <span>{project.code}</span>
                    <span>{formatJalali(project.endDate)}</span>
                    <span>{toFa(project.progress)}٪</span>
                  </div>
                </Link>
              ))}

              {data.upcoming.taskDeadlines.map((task) => (
                <Link key={task.id} to={`/tasks/${task.id}`} style={{ color: 'inherit' }}>
                  <div className="row-between">
                    <span className="small truncate">{task.title}</span>
                    <span className="tiny muted">{formatJalali(task.dueDate)}</span>
                  </div>
                  <div className="tiny muted truncate">
                    {task.project.name} · {TASK_STATUS_LABELS[task.status]}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h3>وضعیت پروژه‌ها</h3>
        </div>
        <div className="card-body row wrap" style={{ gap: 18 }}>
          {openStatuses.length === 0 ? (
            <span className="muted small">پروژه‌ای برای نمایش نیست.</span>
          ) : (
            openStatuses.map((status) => (
              <div key={status} className="row" style={{ gap: 8 }}>
                <Badge tone="slate">{PROJECT_STATUS_LABELS[status]}</Badge>
                <span className="strong num">{toFa(data.projects.byStatus[status])}</span>
              </div>
            ))
          )}
          <span className="tiny muted" style={{ marginInlineStart: 'auto' }}>
            اولویت‌ها: {Object.values(PRIORITY_LABELS).join(' / ')}
          </span>
        </div>
      </div>
    </div>
  );
}
