import { useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ErrorNote, Field } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/api';
import { toFa } from '../lib/jalali';

const DEMO_ACCOUNTS = [
  { label: 'مدیر سیستم', username: 'admin', password: 'Admin@123456' },
  { label: 'مدیر پروژه', username: 'manager', password: 'Manager@123456' },
  { label: 'کارشناس', username: 'sara', password: 'Staff@123456' },
  { label: 'کارفرما', username: 'client', password: 'Client@123456' },
];

export function LoginPage() {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signIn(identifier, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <section className="login-art">
        <div>
          <div className="row">
            <div className="brand-mark">گ</div>
            <div>
              <div className="brand-title">سامانه گزارش پروژه</div>
              <div className="brand-sub">Sadr Reporting Suite</div>
            </div>
          </div>
          <h2 style={{ marginTop: 48 }}>
            گزارش روزانه، مدیریت پروژه و تقویم شمسی در یک فضای کاری
          </h2>
          <p>
            گزارش کار تیم را ثبت کنید، پیشرفت تسک‌ها و مراحل را دنبال کنید و مناسبت‌ها و رویدادها را
            روی تقویم شمسی ببینید.
          </p>
          <div className="login-features">
            <div className="login-feature">
              <span className="dot" />
              گزارش‌های روزانه با فایل پیوست تصویر، ویدئو و سند
            </div>
            <div className="login-feature">
              <span className="dot" />
              پروژه، تسک و مراحل با کنترل دسترسی نقش‌محور
            </div>
            <div className="login-feature">
              <span className="dot" />
              تقویم شمسی با مناسبت‌های رسمی و سررسید پروژه‌ها
            </div>
          </div>
        </div>
        <div className="tiny" style={{ color: '#64748b' }}>
          نسخه {toFa('1.0.0')} — داده‌ها روی سرور سازمان نگهداری می‌شود
        </div>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <h1>ورود به حساب</h1>
          <p className="muted small" style={{ marginBottom: 24 }}>
            نام کاربری یا ایمیل خود را وارد کنید
          </p>

          <form className="stack" onSubmit={submit}>
            {error ? <ErrorNote message={error} /> : null}
            <Field label="نام کاربری یا ایمیل">
              <input
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                autoComplete="username"
                placeholder="admin"
                required
              />
            </Field>
            <Field label="رمز عبور">
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                placeholder="••••••••"
                required
              />
            </Field>
            <button type="submit" className="btn btn-primary" disabled={submitting} style={{ marginTop: 4 }}>
              {submitting ? 'در حال ورود…' : 'ورود'}
            </button>
          </form>

          <div className="demo-accounts">
            <div className="small strong" style={{ marginBottom: 6 }}>
              حساب‌های نمونه برای آزمایش
            </div>
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.username}
                type="button"
                className="demo-account"
                onClick={() => {
                  setIdentifier(account.username);
                  setPassword(account.password);
                }}
              >
                <span>{account.label}</span>
                <span className="num" dir="ltr">
                  {account.username} / {account.password}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
