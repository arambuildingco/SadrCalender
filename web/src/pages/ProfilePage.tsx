import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar, Badge, ErrorNote, Field } from '../components/ui';
import { JalaliDateInput } from '../components/JalaliDateInput';
import { useAuth } from '../context/AuthContext';
import { api, errorMessage } from '../lib/api';
import { ROLE_LABELS, ROLE_TONES } from '../lib/format';
import { formatJalali, isoDay } from '../lib/jalali';
import type { User } from '../lib/types';

export function ProfilePage() {
  const { user, refreshUser, signOut } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [birthDate, setBirthDate] = useState(isoDay(user?.birthDate));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);

  if (!user) return null;

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      await api<User>(`/api/users/${user.id}`, {
        method: 'PATCH',
        body: {
          fullName,
          phone: phone || null,
          address: address || null,
          birthDate: birthDate || null,
        },
      });
      await refreshUser();
      setMessage('اطلاعات پروفایل ذخیره شد.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordError('');
    if (newPassword.length < 8) {
      setPasswordError('رمز عبور جدید حداقل ۸ کاراکتر است.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('تکرار رمز عبور مطابقت ندارد.');
      return;
    }
    setPasswordSaving(true);
    try {
      await api(`/api/users/${user.id}/password`, {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      window.alert('رمز عبور تغییر کرد. لطفاً دوباره وارد شوید.');
      await signOut();
      navigate('/login', { replace: true });
    } catch (err) {
      setPasswordError(errorMessage(err));
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <div className="page-title">پروفایل من</div>
          <div className="page-desc">اطلاعات شخصی و امنیت حساب</div>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h3>اطلاعات شخصی</h3>
            </div>
            <div className="card-body stack">
              <div className="row">
                <Avatar name={user.fullName} url={user.avatarUrl} size="lg" />
                <div>
                  <div className="strong">{user.fullName}</div>
                  <div className="row" style={{ gap: 6, marginTop: 4 }}>
                    <Badge tone={ROLE_TONES[user.role]}>{ROLE_LABELS[user.role]}</Badge>
                    <span className="tiny muted" dir="ltr">
                      {user.username}
                    </span>
                  </div>
                </div>
              </div>

              {error ? <ErrorNote message={error} /> : null}
              {message ? (
                <div className="badge badge-green" style={{ padding: '8px 12px' }}>
                  {message}
                </div>
              ) : null}

              <form className="form-grid" onSubmit={saveProfile}>
                <Field label="نام و نام خانوادگی" full>
                  <input value={fullName} onChange={(event) => setFullName(event.target.value)} required minLength={3} />
                </Field>
                <Field label="ایمیل" hint="ایمیل فقط توسط مدیر سیستم تغییر می‌کند">
                  <input value={user.email} dir="ltr" disabled />
                </Field>
                <Field label="تلفن">
                  <input value={phone ?? ''} onChange={(event) => setPhone(event.target.value)} dir="ltr" />
                </Field>
                <Field label="تاریخ تولد" full>
                  <JalaliDateInput value={birthDate} onChange={setBirthDate} />
                </Field>
                <Field label="نشانی" full>
                  <textarea value={address ?? ''} onChange={(event) => setAddress(event.target.value)} rows={2} />
                </Field>
                <div className="field-full">
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'در حال ذخیره…' : 'ذخیره تغییرات'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h3>اطلاعات سازمانی</h3>
            </div>
            <div className="card-body">
              <dl className="kv">
                <dt>کد پرسنلی</dt>
                <dd>{user.employeeCode || '—'}</dd>
                <dt>سمت</dt>
                <dd>{user.jobTitle || '—'}</dd>
                <dt>واحد</dt>
                <dd>{user.department || '—'}</dd>
                <dt>تاریخ استخدام</dt>
                <dd>{formatJalali(user.hireDate)}</dd>
              </dl>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h3>تغییر رمز عبور</h3>
            </div>
            <div className="card-body">
              <form className="stack" onSubmit={changePassword}>
                {passwordError ? <ErrorNote message={passwordError} /> : null}
                <Field label="رمز عبور فعلی">
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    dir="ltr"
                    required
                  />
                </Field>
                <Field label="رمز عبور جدید" hint="حداقل ۸ کاراکتر">
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    dir="ltr"
                    required
                  />
                </Field>
                <Field label="تکرار رمز عبور جدید">
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    dir="ltr"
                    required
                  />
                </Field>
                <button type="submit" className="btn btn-primary" disabled={passwordSaving}>
                  {passwordSaving ? 'در حال تغییر…' : 'تغییر رمز عبور'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
