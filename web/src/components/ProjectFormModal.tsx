import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api, apiList, errorMessage } from '../lib/api';
import { PRIORITY_LABELS, PROJECT_STATUS_LABELS } from '../lib/format';
import { isoDay } from '../lib/jalali';
import type { Priority, Project, ProjectStatus, User } from '../lib/types';
import { ErrorNote, Field, Modal } from './ui';
import { JalaliDateInput } from './JalaliDateInput';

interface Props {
  project?: Project;
  onClose: () => void;
  onSaved: (project: Project) => void;
}

export function ProjectFormModal({ project, onClose, onSaved }: Props) {
  const [name, setName] = useState(project?.name ?? '');
  const [code, setCode] = useState(project?.code ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'ACTIVE');
  const [priority, setPriority] = useState<Priority>(project?.priority ?? 'MEDIUM');
  const [startDate, setStartDate] = useState(isoDay(project?.startDate));
  const [endDate, setEndDate] = useState(isoDay(project?.endDate));
  const [budget, setBudget] = useState(project?.budget ? String(project.budget) : '');
  const [location, setLocation] = useState(project?.location ?? '');
  const [clientId, setClientId] = useState(project?.clientId ?? '');
  const [clients, setClients] = useState<User[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiList<User>('/api/users?role=CLIENT&pageSize=100')
      .then((result) => setClients(result.items))
      .catch(() => setClients([]));
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    const body = {
      name,
      code: code || undefined,
      description: description || null,
      status,
      priority,
      startDate: startDate || null,
      endDate: endDate || null,
      budget: budget ? Number(budget) : null,
      location: location || null,
      clientId: clientId || null,
    };
    try {
      const saved = project
        ? await api<Project>(`/api/projects/${project.id}`, { method: 'PATCH', body })
        : await api<Project>('/api/projects', { method: 'POST', body });
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={project ? 'ویرایش پروژه' : 'پروژه جدید'}
      onClose={onClose}
      wide
      footer={
        <>
          <button type="submit" form="project-form" className="btn btn-primary" disabled={saving}>
            {saving ? 'در حال ذخیره…' : 'ذخیره پروژه'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            انصراف
          </button>
        </>
      }
    >
      <form id="project-form" className="stack" onSubmit={submit}>
        {error ? <ErrorNote message={error} /> : null}
        <div className="form-grid">
          <Field label="نام پروژه" full>
            <input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} />
          </Field>
          <Field label="کد پروژه" hint="خالی بگذارید تا خودکار ساخته شود">
            <input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              dir="ltr"
              placeholder="PRJ-1404"
            />
          </Field>
          <Field label="کارفرما">
            <select value={clientId} onChange={(event) => setClientId(event.target.value)}>
              <option value="">— بدون کارفرما —</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.fullName}
                </option>
              ))}
            </select>
          </Field>
          <Field label="وضعیت">
            <select value={status} onChange={(event) => setStatus(event.target.value as ProjectStatus)}>
              {Object.entries(PROJECT_STATUS_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="اولویت">
            <select value={priority} onChange={(event) => setPriority(event.target.value as Priority)}>
              {Object.entries(PRIORITY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="تاریخ شروع">
            <JalaliDateInput value={startDate} onChange={setStartDate} />
          </Field>
          <Field label="تاریخ پایان">
            <JalaliDateInput value={endDate} onChange={setEndDate} />
          </Field>
          <Field label="بودجه (ریال)">
            <input
              type="number"
              min={0}
              value={budget}
              onChange={(event) => setBudget(event.target.value)}
              dir="ltr"
            />
          </Field>
          <Field label="محل اجرا">
            <input value={location} onChange={(event) => setLocation(event.target.value)} />
          </Field>
          <Field label="توضیحات" full>
            <textarea
              value={description ?? ''}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
            />
          </Field>
        </div>
      </form>
    </Modal>
  );
}
