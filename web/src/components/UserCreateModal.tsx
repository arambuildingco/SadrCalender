import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, errorMessage } from '../lib/api';
import { ROLE_LABELS } from '../lib/format';
import type { Role, User } from '../lib/types';
import { ErrorNote, Field, Modal } from './ui';

export function UserCreateModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (user: User) => void;
}) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('CLIENT');
  const [phone, setPhone] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const created = await api<User>('/api/users', {
        method: 'POST',
        body: {
          fullName,
          email,
          username,
          password,
          role,
          phone: phone || null,
          jobTitle: jobTitle || null,
          department: department || null,
          employeeCode: employeeCode || null,
        },
      });
      onSaved(created);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="کاربر جدید"
      onClose={onClose}
      wide
      footer={
        <>
          <button type="submit" form="user-form" className="btn btn-primary" disabled={saving}>
            {saving ? 'در حال ایجاد…' : 'ایجاد کاربر'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            انصراف
          </button>
        </>
      }
    >
      <form id="user-form" className="stack" onSubmit={submit}>
        {error ? <ErrorNote message={error} /> : null}
        <div className="form-grid">
          <Field label="نام و نام خانوادگی" full>
            <input value={fullName} onChange={(event) => setFullName(event.target.value)} required minLength={3} />
          </Field>
          <Field label="ایمیل">
            <input
              type="email"
              dir="ltr"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </Field>
          <Field label="نام کاربری" hint="حروف انگلیسی، عدد، نقطه، خط تیره">
            <input
              dir="ltr"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
              minLength={3}
            />
          </Field>
          <Field label="رمز عبور" hint="حداقل ۸ کاراکتر">
            <input
              type="password"
              dir="ltr"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={8}
            />
          </Field>
          <Field label="نقش">
            <select value={role} onChange={(event) => setRole(event.target.value as Role)}>
              {Object.entries(ROLE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="تلفن">
            <input dir="ltr" value={phone} onChange={(event) => setPhone(event.target.value)} />
          </Field>
          <Field label="عنوان شغلی">
            <input value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} />
          </Field>
          <Field label="دپارتمان">
            <input value={department} onChange={(event) => setDepartment(event.target.value)} />
          </Field>
          <Field label="کد پرسنلی">
            <input dir="ltr" value={employeeCode} onChange={(event) => setEmployeeCode(event.target.value)} />
          </Field>
        </div>
      </form>
    </Modal>
  );
}
