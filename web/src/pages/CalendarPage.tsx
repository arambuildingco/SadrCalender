import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EventFormModal } from '../components/EventFormModal';
import { ReportEditorModal } from '../components/ReportEditorModal';
import { Badge, EmptyState, ErrorNote, Loading } from '../components/ui';
import { ChevronLeft, ChevronRight, PlusIcon, ReportIcon } from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { useLoader } from '../hooks/useLoader';
import { api, apiList, errorMessage } from '../lib/api';
import {
  JALALI_MONTHS,
  JALALI_WEEKDAYS,
  JALALI_WEEKDAYS_SHORT,
  addJalaliMonths,
  formatJalaliLong,
  toFa,
  todayJalaliKey,
} from '../lib/jalali';
import type { CalendarEvent, MonthData, Project } from '../lib/types';

export function CalendarPage() {
  const { user } = useAuth();
  const todayKey = todayJalaliKey();
  const [year, setYear] = useState(() => Number(todayKey.split('-')[0]));
  const [month, setMonth] = useState(() => Number(todayKey.split('-')[1]));
  const [selected, setSelected] = useState(todayKey);
  const [creating, setCreating] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportNote, setReportNote] = useState('');
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');

  const { data, loading, error, reload } = useLoader<MonthData>(
    () => api<MonthData>(`/api/calendar/month/${year}/${month}`),
    [year, month],
  );

  const projects = useLoader<{ items: Project[] }>(
    () => apiList<Project>('/api/projects?pageSize=100'),
    [],
  );

  const selectDay = (key: string) => {
    setSelected(key);
    setReportNote('');
  };

  const moveMonth = (offset: number) => {
    const next = addJalaliMonths(year, month, offset);
    setYear(next.jy);
    setMonth(next.jm);
    selectDay(`${next.jy}-${String(next.jm).padStart(2, '0')}-01`);
  };

  const goToday = () => {
    const [jy, jm] = todayKey.split('-').map(Number);
    setYear(jy);
    setMonth(jm);
    selectDay(todayKey);
  };

  const refreshMonth = async () => {
    setSyncing(true);
    setSyncError('');
    try {
      await api('/api/calendar/sync', { method: 'POST', body: { year, month } });
      reload();
    } catch (err) {
      setSyncError(errorMessage(err));
    } finally {
      setSyncing(false);
    }
  };

  const deleteEvent = async (event: CalendarEvent) => {
    if (!window.confirm(`رویداد «${event.title}» حذف شود؟`)) return;
    try {
      await api(`/api/calendar/events/${event.id}`, { method: 'DELETE' });
      reload();
    } catch (err) {
      window.alert(errorMessage(err));
    }
  };

  if (loading) return <Loading />;
  if (error) return <ErrorNote message={error} />;
  if (!data) return null;

  const selectedDay = data.days.find((day) => day.jalaliDate === selected);
  const canEditEvent = (event: CalendarEvent) =>
    Boolean(user && (event.ownerId === user.id || user.role === 'ADMIN'));

  const blanks = Array.from({ length: data.firstWeekday }, (_, index) => index);

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <div className="page-title">تقویم شمسی</div>
          <div className="page-desc">
            مناسبت‌ها، رویدادهای سازمان و سررسید پروژه‌ها
          </div>
        </div>
        <div className="row wrap">
          <button type="button" className="btn btn-ghost" onClick={refreshMonth} disabled={syncing}>
            {syncing ? 'در حال همگام‌سازی…' : 'به‌روزرسانی مناسبت‌ها'}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setReporting(true)}
            disabled={!selectedDay}
          >
            <ReportIcon width={16} height={16} /> ثبت گزارش روز
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setCreating(true)}
            disabled={!selectedDay}
          >
            <PlusIcon width={16} height={16} /> رویداد جدید
          </button>
        </div>
      </div>

      {syncError ? <ErrorNote message={syncError} /> : null}

      <div className="calendar-shell">
        <div className="card" style={{ overflow: 'hidden' }}>
          <div className="calendar-head">
            <div className="row">
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => moveMonth(-1)} title="ماه قبل">
                <ChevronRight width={16} height={16} />
              </button>
              <div className="calendar-title">
                {data.monthName} {toFa(data.year)}
              </div>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => moveMonth(1)} title="ماه بعد">
                <ChevronLeft width={16} height={16} />
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={goToday}>
                امروز
              </button>
            </div>
            <div className="month-legends">
              <span>
                <span className="legend-dot" style={{ background: '#6366f1' }} />
                رویداد
              </span>
              <span>
                <span className="legend-dot" style={{ background: '#dc2626' }} />
                تعطیل / مناسبت
              </span>
              <span>
                <span className="legend-dot" style={{ background: '#d97706' }} />
                سررسید پروژه
              </span>
            </div>
          </div>

          <div className="calendar-weekdays">
            {JALALI_WEEKDAYS.map((day, index) => (
              <div key={day} title={day}>
                {JALALI_WEEKDAYS_SHORT[index]}
              </div>
            ))}
          </div>

          <div className="calendar-grid">
            {blanks.map((blank) => (
              <div key={`blank-${blank}`} className="calendar-cell blank" />
            ))}
            {data.days.map((day) => {
              const classes = ['calendar-cell'];
              if (day.isHoliday) classes.push('holiday');
              if (day.jalaliDate === todayKey) classes.push('today');
              if (day.jalaliDate === selected) classes.push('selected');
              return (
                <div
                  key={day.jalaliDate}
                  className={classes.join(' ')}
                  onClick={() => selectDay(day.jalaliDate)}
                >
                  <span className="day-number num">{toFa(day.day)}</span>
                  <div className="cell-events">
                    {day.holidays.slice(0, 1).map((holiday) => (
                      <div key={holiday.id} className="cell-holiday" title={holiday.title}>
                        {holiday.title}
                      </div>
                    ))}
                    {day.events.slice(0, 2).map((event) => (
                      <div
                        key={`${event.id}-${day.jalaliDate}`}
                        className="cell-event"
                        title={event.title}
                        style={{
                          background: `${event.color ?? '#6366f1'}1f`,
                          color: event.color ?? '#4f46e5',
                        }}
                      >
                        {event.title}
                      </div>
                    ))}
                    {day.milestones.slice(0, 1).map((milestone, index) => (
                      <div key={`${milestone.refId}-${index}`} className="cell-milestone" title={milestone.title}>
                        {milestone.type === 'TASK_DUE' ? '◷ ' : '◆ '}
                        {milestone.title}
                      </div>
                    ))}
                  </div>
                  {day.holidays.length + day.events.length + day.milestones.length > 3 ? (
                    <div className="dot-row">
                      <span className="tiny muted">
                        +{toFa(day.holidays.length + day.events.length + day.milestones.length - 3)}
                      </span>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <div className="panel-section">
            <div className="row-between">
              <div className="day-panel-title">
                {selectedDay
                  ? formatJalaliLong(`${selectedDay.gregorianDate}T00:00:00.000Z`)
                  : 'روزی انتخاب نشده'}
              </div>
              {selectedDay ? (
                <span className="tiny muted num">{selectedDay.gregorianDate}</span>
              ) : null}
            </div>
            {selectedDay?.isHoliday ? (
              <div style={{ marginTop: 6 }}>
                <Badge tone="red">تعطیل</Badge>
              </div>
            ) : null}
            {reportNote ? (
              <div className="tiny" style={{ marginTop: 6, color: 'var(--green)' }}>
                {reportNote}
              </div>
            ) : null}
            {selectedDay ? (
              <button
                type="button"
                className="btn btn-soft btn-sm"
                style={{ marginTop: 10 }}
                onClick={() => setReporting(true)}
              >
                <ReportIcon width={15} height={15} /> ثبت گزارش این روز
              </button>
            ) : null}
          </div>

          {!selectedDay ? (
            <EmptyState title="روزی از تقویم را انتخاب کنید" />
          ) : (
            <>
              <div className="panel-section">
                <div className="small strong" style={{ marginBottom: 8 }}>
                  مناسبت‌ها
                </div>
                {selectedDay.holidays.length === 0 ? (
                  <div className="tiny muted">مناسبتی برای این روز ثبت نشده است.</div>
                ) : (
                  <div className="stack" style={{ gap: 6 }}>
                    {selectedDay.holidays.map((holiday) => (
                      <div key={holiday.id} className="tiny">
                        <span className={holiday.isHoliday ? 'strong' : ''} style={{ color: holiday.isHoliday ? 'var(--red)' : 'var(--text-soft)' }}>
                          {holiday.title}
                        </span>
                        {holiday.additionalDescription ? (
                          <div className="muted" style={{ fontSize: 10.5 }}>
                            {holiday.additionalDescription}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="panel-section">
                <div className="row-between" style={{ marginBottom: 8 }}>
                  <span className="small strong">رویدادها</span>
                  <button type="button" className="link-btn" onClick={() => setCreating(true)}>
                    افزودن
                  </button>
                </div>
                {selectedDay.events.length === 0 ? (
                  <div className="tiny muted">رویدادی برای این روز نیست.</div>
                ) : (
                  <div className="stack" style={{ gap: 10 }}>
                    {selectedDay.events.map((event) => (
                      <div key={event.id}>
                        <div className="row" style={{ gap: 6 }}>
                          <span
                            className="legend-dot"
                            style={{ background: event.color ?? '#6366f1', marginLeft: 0 }}
                          />
                          <span className="small strong flex-1">{event.title}</span>
                        </div>
                        {event.description ? (
                          <div className="tiny muted" style={{ paddingInlineStart: 12 }}>
                            {event.description}
                          </div>
                        ) : null}
                        <div className="tiny muted" style={{ paddingInlineStart: 12 }}>
                          {event.project ? `${event.project.name} · ` : ''}
                          {event.owner.fullName}
                          {event.endDate && event.endDateJalali !== event.startDateJalali
                            ? ' · چندروزه'
                            : ''}
                        </div>
                        {canEditEvent(event) ? (
                          <div className="row" style={{ paddingInlineStart: 12, gap: 4 }}>
                            <button type="button" className="link-btn" onClick={() => setEditing(event)}>
                              ویرایش
                            </button>
                            <button
                              type="button"
                              className="link-btn danger"
                              onClick={() => deleteEvent(event)}
                            >
                              حذف
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="panel-section">
                <div className="small strong" style={{ marginBottom: 8 }}>
                  سررسیدها
                </div>
                {selectedDay.milestones.length === 0 ? (
                  <div className="tiny muted">سررسیدی برای این روز نیست.</div>
                ) : (
                  <div className="stack" style={{ gap: 8 }}>
                    {selectedDay.milestones.map((milestone, index) => (
                      <Link
                        key={`${milestone.refId}-${index}`}
                        to={
                          milestone.type === 'TASK_DUE'
                            ? `/tasks/${milestone.refId}`
                            : `/projects/${milestone.projectId}`
                        }
                        className="tiny"
                      >
                        {milestone.title}
                        <div className="muted" style={{ fontSize: 10.5 }}>
                          {milestone.projectName}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {data.source === 'network' ? (
            <div className="panel-section tiny muted">
              مناسبت‌ها از سرویس آنلاین دریافت شد ({toFa(data.fetchedDays)} روز).
            </div>
          ) : null}
        </div>
      </div>

      {creating && selectedDay ? (
        <EventFormModal
          defaultDate={selectedDay.gregorianDate}
          projects={projects.data?.items ?? []}
          onClose={() => setCreating(false)}
          onSaved={reload}
        />
      ) : null}

      {reporting && selectedDay ? (
        <ReportEditorModal
          defaultDate={selectedDay.gregorianDate}
          projects={projects.data?.items ?? []}
          onClose={() => setReporting(false)}
          onSaved={() => setReportNote('گزارش شما برای این روز ثبت شد.')}
        />
      ) : null}

      {editing ? (
        <EventFormModal
          event={editing}
          projects={projects.data?.items ?? []}
          onClose={() => setEditing(null)}
          onSaved={reload}
        />
      ) : null}

      <div className="card">
        <div className="card-body tiny muted">
          مناسبت‌های ماه {JALALI_MONTHS[month - 1]} {toFa(year)} شامل {toFa(data.holidays.length)} عنوان است.
        </div>
      </div>
    </div>
  );
}
