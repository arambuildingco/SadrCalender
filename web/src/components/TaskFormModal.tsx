import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, errorMessage } from '../lib/api';
import { PRIORITY_LABELS, TASK_STATUS_LABELS } from '../lib/format';
import type { Priority, Task, TaskStatus, UserSummary } from '../lib/types';
import { ErrorNote, Field, Modal } from './ui';
import { JalaliDateInput } from './JalaliDateInput';

interface Props {
  projectId: string;
  members: UserSummary[];
  onClose: () => void;
  onSaved: (task: Task) => void;
}

export function TaskFormModal({ projectId, members, onClose, onSaved }: Props) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [status, setStatus] = useState<TaskStatus>('TODO');
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [stepsText, setStepsText] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    const steps = stepsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => ({ title: line }));
    try {
      const task = await api<Task>(`/api/projects/${projectId}/tasks`, {
        method: 'POST',
        body: {
          title,
          description: description || null,
          assigneeId: assigneeId || null,
          status,
          priority,
          startDate: startDate || null,
          dueDate: dueDate || null,
          steps,
        },
      });
      onSaved(task);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="تسک جدید"
      onClose={onClose}
      wide
      footer={
        <>
          <button type="submit" form="task-form" className="btn btn-primary" disabled={saving}>
            {saving ? 'در حال ذخیره…' : 'ایجاد تسک'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            انصراف
          </button>
        </>
      }
    >
      <form id="task-form" className="stack" onSubmit={submit}>
        {error ? <ErrorNote message={error} /> : null}
        <div className="form-grid">
          <Field label="عنوان تسک" full>
            <input value={title} onChange={(event) => setTitle(event.target.value)} required minLength={2} />
          </Field>
          <Field label="مسئول انجام">
            <select value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}>
              <option value="">— بدون مسئول —</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.fullName}
                </option>
              ))}
            </select>
          </Field>
          <Field label="وضعیت">
            <select value={status} onChange={(event) => setStatus(event.target.value as TaskStatus)}>
              {Object.entries(TASK_STATUS_LABELS).map(([key, label]) => (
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
          <Field label="سررسید">
            <JalaliDateInput value={dueDate} onChange={setDueDate} />
          </Field>
          <Field label="توضیحات" full>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
            />
          </Field>
          <Field label="مراحل انجام" hint="هر مرحله در یک خط؛ می‌توانید بعداً هم اضافه کنید" full>
            <textarea value={stepsText} onChange={(event) => setStepsText(event.target.value)} rows={3} />
          </Field>
        </div>
      </form>
    </Modal>
  );
}
