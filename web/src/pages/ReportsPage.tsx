import { useState } from 'react';
import { ReportEditorModal } from '../components/ReportEditorModal';
import { AttachmentPreview, isPdfAttachment } from '../components/AttachmentPreview';
import { Avatar, Badge, EmptyState, ErrorNote, Loading, Modal } from '../components/ui';
import { PaperclipIcon, PlayIcon, PlusIcon, ReportIcon, TrashIcon } from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { useLoader } from '../hooks/useLoader';
import { api, apiList, errorMessage, withQuery } from '../lib/api';
import { VISIBILITY_LABELS } from '../lib/format';
import { formatJalali, formatJalaliLong, toFa } from '../lib/jalali';
import type { Project, Report, ReportAttachment } from '../lib/types';

export function ReportsPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [projectId, setProjectId] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Report | null>(null);
  const [selected, setSelected] = useState<Report | null>(null);
  const [preview, setPreview] = useState<ReportAttachment | null>(null);
  const [detailError, setDetailError] = useState('');

  const projects = useLoader<{ items: Project[] }>(
    () => apiList<Project>('/api/projects?pageSize=100'),
    [],
  );

  const { data, loading, error, reload } = useLoader<{ items: Report[]; total: number }>(
    () =>
      apiList<Report>(
        withQuery('/api/reports', { q: query, type, projectId, pageSize: 50 }),
      ),
    [query, type, projectId],
  );

  const canEditReport = (report: Report) =>
    Boolean(user && (report.authorId === user.id || user.role === 'ADMIN'));

  const deleteReport = async (report: Report) => {
    if (!window.confirm(`گزارش «${report.title}» حذف شود؟`)) return;
    try {
      await api(`/api/reports/${report.id}`, { method: 'DELETE' });
      setSelected(null);
      reload();
    } catch (err) {
      window.alert(errorMessage(err));
    }
  };

  const deleteAttachment = async (report: Report, attachmentId: string) => {
    if (!window.confirm('این پیوست حذف شود؟')) return;
    setDetailError('');
    try {
      await api(`/api/reports/${report.id}/attachments/${attachmentId}`, { method: 'DELETE' });
      const updated = { ...report, attachments: report.attachments.filter((item) => item.id !== attachmentId) };
      setSelected(updated);
      setPreview((current) => (current?.id === attachmentId ? null : current));
      reload();
    } catch (err) {
      setDetailError(errorMessage(err));
    }
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <div className="page-title">گزارش‌های روزانه</div>
          <div className="page-desc">گزارش‌های خودتان و هم‌تیمی‌ها</div>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
          <PlusIcon width={16} height={16} /> گزارش جدید
        </button>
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
          placeholder="جستجو در عنوان یا متن گزارش…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select value={type} onChange={(event) => setType(event.target.value)}>
          <option value="">همه انواع</option>
          <option value="normal">گزارش عمومی</option>
          <option value="project">گزارش پروژه</option>
          <option value="task">گزارش تسک</option>
        </select>
        <select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
          <option value="">همه پروژه‌ها</option>
          {(projects.data?.items ?? []).map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-ghost">
          جستجو
        </button>
        {data ? <span className="tiny muted">{toFa(data.total)} گزارش</span> : null}
      </form>

      {error ? <ErrorNote message={error} /> : null}
      {loading ? <Loading /> : null}

      {!loading && data && data.items.length === 0 ? (
        <div className="card">
          <EmptyState
            title="گزارشی یافت نشد"
            description="اولین گزارش روز را ثبت کنید"
            icon={<ReportIcon />}
          />
        </div>
      ) : null}

      {!loading && data && data.items.length > 0 ? (
        <div className="card">
          {data.items.map((report) => (
            <div key={report.id} className="list-item" style={{ alignItems: 'flex-start' }}>
              <Avatar name={report.author.fullName} url={report.author.avatarUrl} />
              <div className="flex-1" style={{ minWidth: 0 }}>
                <div className="row wrap" style={{ gap: 8 }}>
                  <span className="strong">{report.title}</span>
                  {report.project ? (
                    <Badge tone="blue">{report.project.name}</Badge>
                  ) : (
                    <Badge tone="slate">عمومی</Badge>
                  )}
                  <Badge tone={report.visibility === 'PRIVATE' ? 'slate' : 'green'}>
                    {VISIBILITY_LABELS[report.visibility]}
                  </Badge>
                  {report.task ? <Badge tone="violet">تسک: {report.task.title}</Badge> : null}
                </div>
                <p className="soft small truncate" style={{ marginTop: 3 }}>
                  {report.content}
                </p>
                <div className="meta-row tiny">
                  <span>{report.author.fullName}</span>
                  <span>{formatJalaliLong(report.reportDate)}</span>
                  {report.hoursWorked != null ? <span>{toFa(report.hoursWorked)} ساعت</span> : null}
                  {report.attachments.length > 0 ? (
                    <span className="row" style={{ gap: 3 }}>
                      <PaperclipIcon width={12} height={12} /> {toFa(report.attachments.length)} پیوست
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="row">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setPreview(null);
                    setSelected(report);
                  }}
                >
                  مشاهده
                </button>
                {canEditReport(report) ? (
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => setEditing(report)}
                  >
                    ویرایش
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {creating ? (
        <ReportEditorModal
          projects={projects.data?.items ?? []}
          onClose={() => setCreating(false)}
          onSaved={reload}
        />
      ) : null}

      {editing ? (
        <ReportEditorModal
          report={editing}
          projects={projects.data?.items ?? []}
          onClose={() => setEditing(null)}
          onSaved={reload}
        />
      ) : null}

      {selected ? (
        <Modal
          title={selected.title}
          onClose={() => {
            setSelected(null);
            setPreview(null);
            setDetailError('');
          }}
          wide
          footer={
            <>
              {canEditReport(selected) ? (
                <>
                  <button
                    type="button"
                    className="btn btn-soft"
                    onClick={() => {
                      setEditing(selected);
                      setSelected(null);
                    }}
                  >
                    ویرایش گزارش
                  </button>
                  <button type="button" className="btn btn-danger" onClick={() => deleteReport(selected)}>
                    <TrashIcon width={15} height={15} /> حذف
                  </button>
                </>
              ) : null}
              <button
                type="button"
                className="btn btn-ghost"
                style={{ marginInlineStart: 'auto' }}
                onClick={() => setSelected(null)}
              >
                بستن
              </button>
            </>
          }
        >
          <div className="stack">
            {detailError ? <ErrorNote message={detailError} /> : null}
            <div className="row wrap" style={{ gap: 8 }}>
              <Avatar name={selected.author.fullName} url={selected.author.avatarUrl} size="sm" />
              <span className="small strong">{selected.author.fullName}</span>
              <span className="tiny muted">{formatJalaliLong(selected.reportDate)}</span>
              {selected.hoursWorked != null ? (
                <span className="tiny muted">{toFa(selected.hoursWorked)} ساعت کارکرد</span>
              ) : null}
              <Badge tone={selected.visibility === 'PRIVATE' ? 'slate' : 'green'}>
                {VISIBILITY_LABELS[selected.visibility]}
              </Badge>
            </div>

            {selected.project ? (
              <div className="meta-row small">
                <span>پروژه: {selected.project.name}</span>
                {selected.task ? <span>تسک: {selected.task.title}</span> : null}
                {selected.step ? <span>مرحله: {selected.step.title}</span> : null}
              </div>
            ) : null}

            <p className="soft" style={{ whiteSpace: 'pre-line', lineHeight: 2 }}>
              {selected.content}
            </p>

            {selected.attachments.length > 0 ? (
              <div>
                <div className="small strong" style={{ marginBottom: 8 }}>
                  پیوست‌ها
                </div>
                {preview ? (
                  <AttachmentPreview attachment={preview} onClose={() => setPreview(null)} />
                ) : null}
                <div className="attach-grid">
                  {selected.attachments.map((attachment) => (
                    <div
                      key={attachment.id}
                      className={`attach${preview?.id === attachment.id ? ' is-active' : ''}`}
                    >
                      <button
                        type="button"
                        className="attach-open"
                        title="پیش‌نمایش پیوست"
                        onClick={() => setPreview(attachment)}
                      >
                        {attachment.kind === 'IMAGE' ? (
                          <img src={attachment.url} alt={attachment.originalName} />
                        ) : attachment.kind === 'VIDEO' ? (
                          <span className="attach-doc">
                            <PlayIcon width={24} height={24} />
                            <span>ویدئو</span>
                          </span>
                        ) : (
                          <span className="attach-doc">
                            <PaperclipIcon width={22} height={22} />
                            <span>{isPdfAttachment(attachment) ? 'PDF' : attachment.mimeType}</span>
                          </span>
                        )}
                      </button>
                      <div className="attach-name" title={attachment.originalName}>
                        {attachment.originalName}
                      </div>
                      {canEditReport(selected) ? (
                        <button
                          type="button"
                          className="attach-remove"
                          title="حذف پیوست"
                          onClick={() => deleteAttachment(selected, attachment.id)}
                        >
                          ×
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="tiny muted">
              ثبت‌شده در {formatJalali(selected.createdAt)} — آخرین ویرایش {formatJalali(selected.updatedAt)}
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
