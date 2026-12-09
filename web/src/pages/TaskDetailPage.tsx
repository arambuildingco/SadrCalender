import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Avatar, Badge, EmptyState, ErrorNote, Loading, Progress } from '../components/ui';
import { ChevronRight, ClockIcon, PlusIcon } from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { useLoader } from '../hooks/useLoader';
import { api, errorMessage } from '../lib/api';
import {
  PRIORITY_LABELS,
  PRIORITY_TONES,
  TASK_STATUS_LABELS,
  TASK_STATUS_TONES,
} from '../lib/format';
import { formatJalali, toFa } from '../lib/jalali';
import type { Task, TaskStatus } from '../lib/types';

export function TaskDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const { data: task, loading, error, reload } = useLoader<Task>(
    () => api<Task>(`/api/tasks/${id}`),
    [id],
  );
  const [status, setStatus] = useState<TaskStatus>('TODO');
  const [progress, setProgress] = useState(0);
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [newStep, setNewStep] = useState('');
  const [stepError, setStepError] = useState('');

  // Load the fetched task into the editable fields once per load.
  const [loadedKey, setLoadedKey] = useState('');
  const taskKey = task ? `${task.id}:${task.updatedAt}` : '';
  if (task && taskKey !== loadedKey) {
    setLoadedKey(taskKey);
    setStatus(task.status);
    setProgress(task.progress);
    setDescription(task.description ?? '');
  }

  if (loading) return <Loading />;
  if (error) return <ErrorNote message={error} />;
  if (!task) return null;

  const canManage = user?.role !== 'CLIENT';
  const canEdit = canManage || task.assigneeId === user?.id;

  const saveTask = async () => {
    setSaveError('');
    setSaving(true);
    try {
      await api(`/api/tasks/${task.id}`, { method: 'PATCH', body: { status, progress, description } });
      reload();
    } catch (err) {
      setSaveError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleStep = async (stepId: string, isDone: boolean) => {
    setStepError('');
    try {
      await api(`/api/tasks/${task.id}/steps/${stepId}`, { method: 'PATCH', body: { isDone } });
      reload();
    } catch (err) {
      setStepError(errorMessage(err));
    }
  };

  const addStep = async () => {
    if (!newStep.trim()) return;
    setStepError('');
    try {
      await api(`/api/tasks/${task.id}/steps`, {
        method: 'POST',
        body: { title: newStep.trim(), sortOrder: task.steps.length },
      });
      setNewStep('');
      reload();
    } catch (err) {
      setStepError(errorMessage(err));
    }
  };

  const deleteStep = async (stepId: string) => {
    if (!window.confirm('این مرحله حذف شود؟')) return;
    try {
      await api(`/api/tasks/${task.id}/steps/${stepId}`, { method: 'DELETE' });
      reload();
    } catch (err) {
      setStepError(errorMessage(err));
    }
  };

  const doneSteps = task.steps.filter((step) => step.isDone).length;

  return (
    <div className="stack">
      <Link
        to={task.project ? `/projects/${task.project.id}` : '/tasks'}
        className="row small muted"
        style={{ gap: 4 }}
      >
        <ChevronRight width={14} height={14} />
        {task.project ? `بازگشت به ${task.project.name}` : 'بازگشت به تسک‌ها'}
      </Link>

      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <div className="row wrap" style={{ gap: 8 }}>
            <div className="page-title">{task.title}</div>
            <Badge tone={TASK_STATUS_TONES[task.status]}>{TASK_STATUS_LABELS[task.status]}</Badge>
            <Badge tone={PRIORITY_TONES[task.priority]}>{PRIORITY_LABELS[task.priority]}</Badge>
          </div>
          <div className="page-desc">
            {task.project ? `${task.project.name} · ${task.project.code}` : 'تسک مستقل'}
          </div>
        </div>
        <div className="row">
          <div className="num strong">{toFa(task.progress)}٪</div>
          <div style={{ width: 140 }}>
            <Progress value={task.progress} />
          </div>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h3>شرح تسک</h3>
              {task.createdBy ? <span className="tiny muted">ایجاد: {task.createdBy.fullName}</span> : null}
            </div>
            <div className="card-body stack">
              {canEdit ? (
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={4}
                  placeholder="شرح کار مورد نظر…"
                />
              ) : (
                <p className="soft" style={{ whiteSpace: 'pre-line' }}>
                  {task.description || 'شرحی ثبت نشده است.'}
                </p>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h3>مراحل انجام</h3>
              <span className="tiny muted">
                {toFa(doneSteps)} از {toFa(task.steps.length)} انجام شده
              </span>
            </div>
            {task.steps.length === 0 ? (
              <EmptyState title="مرحله‌ای ثبت نشده است" />
            ) : (
              <div>
                {task.steps.map((step) => (
                  <div key={step.id} className="list-item">
                    <input
                      type="checkbox"
                      checked={step.isDone}
                      disabled={!canEdit}
                      onChange={(event) => toggleStep(step.id, event.target.checked)}
                      style={{ width: 17, height: 17, accentColor: '#4f46e5' }}
                    />
                    <div className="flex-1">
                      <div
                        className="small"
                        style={{
                          textDecoration: step.isDone ? 'line-through' : 'none',
                          color: step.isDone ? 'var(--text-muted)' : 'var(--text)',
                        }}
                      >
                        {step.title}
                      </div>
                      {step.dueDate ? (
                        <div className="tiny muted">سررسید {formatJalali(step.dueDate)}</div>
                      ) : null}
                    </div>
                    {canManage ? (
                      <button type="button" className="link-btn danger" onClick={() => deleteStep(step.id)}>
                        حذف
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
            {canManage ? (
              <div className="card-body" style={{ borderTop: '1px solid var(--border)' }}>
                <div className="row">
                  <input
                    value={newStep}
                    onChange={(event) => setNewStep(event.target.value)}
                    placeholder="عنوان مرحله جدید…"
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') addStep();
                    }}
                  />
                  <button type="button" className="btn btn-soft" onClick={addStep}>
                    <PlusIcon width={15} height={15} /> افزودن
                  </button>
                </div>
                {stepError ? <div className="form-error" style={{ marginTop: 8 }}>{stepError}</div> : null}
              </div>
            ) : null}
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h3>اطلاعات تسک</h3>
            </div>
            <div className="card-body">
              <dl className="kv">
                <dt>مسئول</dt>
                <dd>
                  {task.assignee ? (
                    <span className="row" style={{ gap: 6 }}>
                      <Avatar name={task.assignee.fullName} url={task.assignee.avatarUrl} size="sm" />
                      {task.assignee.fullName}
                    </span>
                  ) : (
                    '—'
                  )}
                </dd>
                <dt>شروع</dt>
                <dd>{formatJalali(task.startDate)}</dd>
                <dt>سررسید</dt>
                <dd>{formatJalali(task.dueDate)}</dd>
                <dt>گزارش‌ها</dt>
                <dd>{toFa(task._count?.reports ?? 0)} گزارش</dd>
                <dt>زیرتسک‌ها</dt>
                <dd>{toFa(task._count?.subtasks ?? 0)} مورد</dd>
              </dl>
            </div>
          </div>

          {canEdit ? (
            <div className="card">
              <div className="card-head">
                <h3>به‌روزرسانی پیشرفت</h3>
              </div>
              <div className="card-body stack">
                {saveError ? <ErrorNote message={saveError} /> : null}
                <div>
                  <label>وضعیت</label>
                  <select value={status} onChange={(event) => setStatus(event.target.value as TaskStatus)}>
                    {Object.entries(TASK_STATUS_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label>درصد پیشرفت: {toFa(progress)}٪</label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={progress}
                    onChange={(event) => setProgress(Number(event.target.value))}
                    style={{ padding: 0 }}
                  />
                </div>
                <button type="button" className="btn btn-primary" onClick={saveTask} disabled={saving}>
                  {saving ? 'در حال ذخیره…' : 'ذخیره تغییرات'}
                </button>
                <div className="tiny muted row" style={{ gap: 6 }}>
                  <ClockIcon width={13} height={13} /> فقط مدیر پروژه یا مسئول تسک می‌تواند تغییر دهد.
                </div>
              </div>
            </div>
          ) : (
            <div className="card">
              <div className="card-body muted small">
                برای تغییر وضعیت این تسک باید مدیر پروژه یا مسئول آن باشید.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
