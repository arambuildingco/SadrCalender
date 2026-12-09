import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, errorMessage } from '../lib/api';
import { isoDay } from '../lib/jalali';
import type { CalendarEvent, EventVisibility, Project } from '../lib/types';
import { ErrorNote, Field, Modal } from './ui';
import { JalaliDateInput } from './JalaliDateInput';

interface Props {
  event?: CalendarEvent;
  defaultDate?: string;
  projects: Project[];
  onClose: () => void;
  onSaved: () => void;
}

export function EventFormModal({ event, defaultDate, projects, onClose, onSaved }: Props) {
  const [title, setTitle] = useState(event?.title ?? '');
  const [description, setDescription] = useState(event?.description ?? '');
  const [startDate, setStartDate] = useState(isoDay(event?.startDate) || defaultDate || '');
  const [endDate, setEndDate] = useState(isoDay(event?.endDate));
  const [allDay, setAllDay] = useState(event?.allDay ?? true);
  const [color, setColor] = useState(event?.color ?? '#6366f1');
  const [visibility, setVisibility] = useState<EventVisibility>(event?.visibility ?? 'ORGANIZATION');
  const [projectId, setProjectId] = useState(event?.projectId ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (formEvent: FormEvent) => {
    formEvent.preventDefault();
    setError('');
    if (!startDate) {
      setError('تاریخ شروع رویداد را وارد کنید');
      return;
    }
    if (visibility === 'PROJECT' && !projectId) {
      setError('برای رویداد پروژه، پروژه را انتخاب کنید');
      return;
    }
    setSaving(true);
    const body = {
      title,
      description: description || null,
      startDate,
      endDate: endDate || null,
      allDay,
      color,
      visibility,
      projectId: projectId || null,
    };
    try {
      if (event) {
        await api(`/api/calendar/events/${event.id}`, { method: 'PATCH', body });
      } else {
        await api('/api/calendar/events', { method: 'POST', body });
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
      title={event ? 'ویرایش رویداد' : 'رویداد تقویم جدید'}
      onClose={onClose}
      footer={
        <>
          <button type="submit" form="event-form" className="btn btn-primary" disabled={saving}>
            {saving ? 'در حال ذخیره…' : 'ذخیره رویداد'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            انصراف
          </button>
        </>
      }
    >
      <form id="event-form" className="stack" onSubmit={submit}>
        {error ? <ErrorNote message={error} /> : null}
        <div className="form-grid">
          <Field label="عنوان" full>
            <input value={title} onChange={(ev) => setTitle(ev.target.value)} required minLength={2} />
          </Field>
          <Field label="تاریخ شروع (شمسی)">
            <JalaliDateInput value={startDate} onChange={setStartDate} />
          </Field>
          <Field label="تاریخ پایان (اختیاری)">
            <JalaliDateInput value={endDate} onChange={setEndDate} />
          </Field>
          <Field label="نوع نمایش">
            <select
              value={visibility}
              onChange={(ev) => setVisibility(ev.target.value as EventVisibility)}
            >
              <option value="ORGANIZATION">سازمانی</option>
              <option value="PROJECT">پروژه</option>
              <option value="PRIVATE">خصوصی</option>
            </select>
          </Field>
          <Field label="پروژه">
            <select
              value={projectId}
              onChange={(ev) => {
                setProjectId(ev.target.value);
                if (ev.target.value) setVisibility('PROJECT');
              }}
            >
              <option value="">— بدون پروژه —</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="رنگ">
            <input
              type="color"
              value={color}
              onChange={(ev) => setColor(ev.target.value)}
              style={{ padding: 3, height: 38 }}
            />
          </Field>
          <Field label="تمام روز">
            <label className="row small" style={{ fontWeight: 400, marginTop: 8 }}>
              <input
                type="checkbox"
                checked={allDay}
                onChange={(ev) => setAllDay(ev.target.checked)}
                style={{ width: 16, height: 16, accentColor: '#4f46e5' }}
              />
              رویداد تمام روز است
            </label>
          </Field>
          <Field label="توضیحات" full>
            <textarea
              value={description ?? ''}
              onChange={(ev) => setDescription(ev.target.value)}
              rows={3}
            />
          </Field>
        </div>
      </form>
    </Modal>
  );
}
