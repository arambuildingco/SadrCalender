import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ProjectFormModal } from '../components/ProjectFormModal';
import { EmptyState, ErrorNote, Loading, Progress, Badge } from '../components/ui';
import { FolderIcon, PlusIcon } from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { useLoader } from '../hooks/useLoader';
import { apiList, withQuery } from '../lib/api';
import {
  PRIORITY_LABELS,
  PRIORITY_TONES,
  PROJECT_STATUS_LABELS,
  PROJECT_STATUS_TONES,
} from '../lib/format';
import { formatJalali, toFa } from '../lib/jalali';
import type { Project } from '../lib/types';

export function ProjectsPage() {
  const { user } = useAuth();
  const canManage = user?.role !== 'CLIENT';
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [creating, setCreating] = useState(false);

  const { data, loading, error, reload } = useLoader<{ items: Project[]; total: number }>(
    () => apiList<Project>(withQuery('/api/projects', { q: query, status, pageSize: 100 })),
    [query, status],
  );

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <div className="page-title">پروژه‌ها</div>
          <div className="page-desc">پروژه‌هایی که به آن‌ها دسترسی دارید</div>
        </div>
        {canManage ? (
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            <PlusIcon width={16} height={16} /> پروژه جدید
          </button>
        ) : null}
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
          placeholder="جستجو در نام یا کد پروژه…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">همه وضعیت‌ها</option>
          {Object.entries(PROJECT_STATUS_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-ghost">
          جستجو
        </button>
        {data ? <span className="tiny muted">{toFa(data.total)} پروژه</span> : null}
      </form>

      {error ? <ErrorNote message={error} /> : null}
      {loading ? <Loading /> : null}

      {!loading && data && data.items.length === 0 ? (
        <div className="card">
          <EmptyState
            title="پروژه‌ای یافت نشد"
            description={canManage ? 'اولین پروژه را ایجاد کنید' : 'هنوز پروژه‌ای به شما اختصاص نیافته است'}
            icon={<FolderIcon />}
          />
        </div>
      ) : null}

      {!loading && data && data.items.length > 0 ? (
        <div className="grid grid-cards">
          {data.items.map((project) => (
            <Link
              key={project.id}
              to={`/projects/${project.id}`}
              className="card"
              style={{ padding: 18, color: 'inherit', display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div className="row-between" style={{ alignItems: 'flex-start' }}>
                <div className="flex-1">
                  <div className="tiny muted num" dir="ltr" style={{ textAlign: 'right' }}>
                    {project.code}
                  </div>
                  <div className="strong" style={{ fontSize: 15, marginTop: 2 }}>
                    {project.name}
                  </div>
                </div>
                <Badge tone={PROJECT_STATUS_TONES[project.status]}>
                  {PROJECT_STATUS_LABELS[project.status]}
                </Badge>
              </div>

              <div className="meta-row">
                <Badge tone={PRIORITY_TONES[project.priority]}>{PRIORITY_LABELS[project.priority]}</Badge>
                <span>کارفرما: {project.client?.fullName ?? '—'}</span>
              </div>

              <div>
                <div className="row-between tiny muted">
                  <span>پیشرفت</span>
                  <span className="num">{toFa(project.progress)}٪</span>
                </div>
                <div style={{ marginTop: 4 }}>
                  <Progress value={project.progress} />
                </div>
              </div>

              <div className="divider" />

              <div className="row-between tiny muted">
                <span>{toFa(project._count.tasks)} تسک</span>
                <span>{toFa(project._count.members)} عضو</span>
                <span>{toFa(project._count.reports)} گزارش</span>
              </div>
              <div className="tiny muted">
                {formatJalali(project.startDate)} تا {formatJalali(project.endDate)}
              </div>
            </Link>
          ))}
        </div>
      ) : null}

      {creating ? (
        <ProjectFormModal onClose={() => setCreating(false)} onSaved={() => reload()} />
      ) : null}
    </div>
  );
}
