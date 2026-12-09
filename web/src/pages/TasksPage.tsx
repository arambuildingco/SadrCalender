import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, Badge, EmptyState, ErrorNote, Loading, Progress } from '../components/ui';
import { TaskIcon } from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { useLoader } from '../hooks/useLoader';
import { apiList, withQuery } from '../lib/api';
import {
  PRIORITY_LABELS,
  PRIORITY_TONES,
  TASK_STATUS_LABELS,
  TASK_STATUS_TONES,
} from '../lib/format';
import { formatJalali, toFa } from '../lib/jalali';
import type { Task } from '../lib/types';

const STATUS_ORDER: Task['status'][] = ['TODO', 'IN_PROGRESS', 'BLOCKED', 'DONE', 'CANCELLED'];

export function TasksPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [mine, setMine] = useState(false);

  const { data, loading, error } = useLoader<{ items: Task[]; total: number }>(
    () =>
      apiList<Task>(
        withQuery('/api/tasks', {
          q: query,
          status,
          assigneeId: mine ? user?.id : undefined,
          pageSize: 100,
        }),
      ),
    [query, status, mine, user?.id],
  );

  const grouped = STATUS_ORDER.map((key) => ({
    key,
    items: (data?.items ?? []).filter((task) => task.status === key),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <div className="page-title">تسک‌ها</div>
          <div className="page-desc">همه تسک‌های پروژه‌های در دسترس شما</div>
        </div>
      </div>

      <form
        className="filters"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(search);
        }}
      >
        <input
          className="search"
          placeholder="جستجو در عنوان تسک…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">همه وضعیت‌ها</option>
          {Object.entries(TASK_STATUS_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={`btn ${mine ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setMine((value) => !value)}
        >
          فقط تسک‌های من
        </button>
        <button type="submit" className="btn btn-ghost">
          جستجو
        </button>
        {data ? <span className="tiny muted">{toFa(data.total)} تسک</span> : null}
      </form>

      {error ? <ErrorNote message={error} /> : null}
      {loading ? <Loading /> : null}

      {!loading && data && data.items.length === 0 ? (
        <div className="card">
          <EmptyState title="تسکی یافت نشد" description="فیلترها را تغییر دهید" icon={<TaskIcon />} />
        </div>
      ) : null}

      {!loading && grouped.length > 0 ? (
        <div className="stack">
          {grouped.map((group) => (
            <div key={group.key} className="card">
              <div className="card-head">
                <div className="row" style={{ gap: 8 }}>
                  <Badge tone={TASK_STATUS_TONES[group.key]}>{TASK_STATUS_LABELS[group.key]}</Badge>
                  <span className="tiny muted">{toFa(group.items.length)} تسک</span>
                </div>
              </div>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>عنوان</th>
                      <th>پروژه</th>
                      <th>مسئول</th>
                      <th>اولویت</th>
                      <th>سررسید</th>
                      <th style={{ width: 140 }}>پیشرفت</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.items.map((task) => (
                      <tr key={task.id}>
                        <td>
                          <Link to={`/tasks/${task.id}`} className="strong">
                            {task.title}
                          </Link>
                          <div className="tiny muted">
                            {toFa(task.steps.filter((step) => step.isDone).length)} از{' '}
                            {toFa(task.steps.length)} مرحله
                          </div>
                        </td>
                        <td className="small">{task.project?.name ?? '—'}</td>
                        <td>
                          {task.assignee ? (
                            <span className="row" style={{ gap: 6 }}>
                              <Avatar
                                name={task.assignee.fullName}
                                url={task.assignee.avatarUrl}
                                size="sm"
                              />
                              <span className="small">{task.assignee.fullName}</span>
                            </span>
                          ) : (
                            <span className="muted small">—</span>
                          )}
                        </td>
                        <td>
                          <Badge tone={PRIORITY_TONES[task.priority]}>{PRIORITY_LABELS[task.priority]}</Badge>
                        </td>
                        <td className="small">{formatJalali(task.dueDate)}</td>
                        <td>
                          <div className="row" style={{ gap: 6 }}>
                            <div className="flex-1">
                              <Progress value={task.progress} />
                            </div>
                            <span className="tiny muted num">{toFa(task.progress)}٪</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
