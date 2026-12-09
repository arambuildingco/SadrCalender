import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { api, apiList, errorMessage } from '../lib/api';
import { isoDay, jalaliToIso, todayJalali } from '../lib/jalali';
import type { Project, Report, Task, Visibility } from '../lib/types';
import { ErrorNote, Field, Modal } from './ui';
import { JalaliDateInput } from './JalaliDateInput';

function todayIso(): string {
  const today = todayJalali();
  return jalaliToIso(today.jy, today.jm, today.jd);
}

interface Props {
  report?: Report;
  projects: Project[];
  defaultDate?: string;
  onClose: () => void;
  onSaved: () => void;
}

export function ReportEditorModal({ report, projects, defaultDate, onClose, onSaved }: Props) {
  const [title, setTitle] = useState(report?.title ?? '');
  const [content, setContent] = useState(report?.content ?? '');
  const [dateIso, setDateIso] = useState(isoDay(report?.reportDate) || defaultDate || todayIso());
  const [hours, setHours] = useState(report?.hoursWorked != null ? String(report.hoursWorked) : '');
  const [visibility, setVisibility] = useState<Visibility>(report?.visibility ?? 'PRIVATE');
  const [projectId, setProjectId] = useState(report?.projectId ?? '');
  const [taskId, setTaskId] = useState(report?.taskId ?? '');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [savedId, setSavedId] = useState(report?.id ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!projectId) {
      setTasks([]);
      setTaskId('');
      return;
    }
    apiList<Task>(`/api/tasks?projectId=${projectId}&pageSize=100`)
      .then((result) => setTasks(result.items))
      .catch(() => setTasks([]));
  }, [projectId]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!dateIso) {
      setError('تاریخ گزارش را وارد کنید');
      return;
    }
    setSaving(true);
    const body = {
      title,
      content,
      reportDate: dateIso,
      hoursWorked: hours ? Number(hours) : null,
      visibility,
      projectId: projectId || null,
      taskId: taskId || null,
    };
    try {
      const saved = savedId
        ? await api<Report>(`/api/reports/${savedId}`, { method: 'PATCH', body })
        : await api<Report>('/api/reports', { method: 'POST', body });
      setSavedId(saved.id);

      if (files.length > 0) {
        const form = new FormData();
        files.forEach((file) => form.append('files', file));
        await api(`/api/reports/${saved.id}/attachments`, { method: 'POST', form });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={report ? 'ویرایش گزارش' : 'گزارش روزانه جدید'}
      onClose={onClose}
      wide
      footer={
        <>
          <button type="submit" form="report-form" className="btn btn-primary" disabled={saving}>
            {saving ? 'در حال ذخیره…' : 'ذخیره گزارش'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            انصراف
          </button>
        </>
      }
    >
      <form id="report-form" className="stack" onSubmit={submit}>
        {error ? <ErrorNote message={error} /> : null}
        <div className="form-grid">
          <Field label="عنوان گزارش" full>
            <input value={title} onChange={(event) => setTitle(event.target.value)} required minLength={2} />
          </Field>
          <Field label="تاریخ گزارش (شمسی)">
            <JalaliDateInput value={dateIso} onChange={setDateIso} />
          </Field>
          <Field label="ساعت کارکرد">
            <input
              type="number"
              min={0}
              max={24}
              step={0.5}
              value={hours}
              onChange={(event) => setHours(event.target.value)}
              dir="ltr"
            />
          </Field>
          <Field label="پروژه" hint="با انتخاب پروژه، گزارش برای تیم پروژه قابل مشاهده می‌شود">
            <select
              value={projectId}
              onChange={(event) => {
                setProjectId(event.target.value);
                setTaskId('');
                if (event.target.value) setVisibility('SHARED');
              }}
            >
              <option value="">— گزارش عمومی (بدون پروژه) —</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="تسک مرتبط">
            <select
              value={taskId}
              onChange={(event) => setTaskId(event.target.value)}
              disabled={!projectId}
            >
              <option value="">— بدون تسک —</option>
              {tasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="سطح دسترسی">
            <select
              value={projectId ? 'SHARED' : visibility}
              onChange={(event) => setVisibility(event.target.value as Visibility)}
              disabled={Boolean(projectId)}
            >
              <option value="PRIVATE">خصوصی (فقط خودم و مدیر)</option>
              <option value="SHARED">اشتراکی (تیم)</option>
            </select>
            {projectId ? (
              <div className="form-hint">گزارش‌های پروژه همیشه برای تیم پروژه اشتراکی هستند.</div>
            ) : null}
          </Field>
          <Field label="متن گزارش" full>
            <textarea
              value={content}
              onChange={(event) => setContent(event.target.value)}
              rows={6}
              required
              minLength={2}
              placeholder="کارهای انجام‌شده، موانع و برنامه‌های بعدی…"
            />
          </Field>
          <Field label="پیوست‌ها" hint="تصویر، ویدئو یا سند — حداکثر ۱۰ فایل" full>
            <input
              ref={fileInput}
              type="file"
              multiple
              onChange={(event) => {
                const selected = Array.from(event.target.files ?? []);
                setFiles((current) => [...current, ...selected]);
                if (fileInput.current) fileInput.current.value = '';
              }}
              style={{ padding: 7 }}
            />
            {files.length > 0 ? (
              <div className="stack" style={{ gap: 6, marginTop: 8 }}>
                {files.map((file, index) => (
                  <div key={`${file.name}-${index}`} className="row-between small">
                    <span className="truncate">
                      {file.name} <span className="muted tiny">({Math.round(file.size / 1024)} KB)</span>
                    </span>
                    <button
                      type="button"
                      className="link-btn danger"
                      onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}
                    >
                      حذف
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </Field>
        </div>
      </form>
    </Modal>
  );
}
