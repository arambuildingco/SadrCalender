import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { UserCreateModal } from '../components/UserCreateModal';
import { Avatar, Badge, ErrorNote, Loading } from '../components/ui';
import { PlusIcon } from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { useLoader } from '../hooks/useLoader';
import { api, apiList, errorMessage, withQuery } from '../lib/api';
import { ROLE_LABELS, ROLE_TONES } from '../lib/format';
import { toFa } from '../lib/jalali';
import type { Role, User } from '../lib/types';

export function UsersPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [creating, setCreating] = useState(false);
  const [actionError, setActionError] = useState('');

  const isAdmin = user?.role === 'ADMIN';

  const { data, loading, error, reload } = useLoader<{ items: User[]; total: number }>(
    () => apiList<User>(withQuery('/api/users', { q: query, role, pageSize: 100 })),
    [query, role],
  );

  if (!user || user.role === 'CLIENT') return <Navigate to="/" replace />;

  const changeRole = async (target: User, nextRole: Role) => {
    if (nextRole === target.role) return;
    if (!window.confirm(`نقش «${target.fullName}» به «${ROLE_LABELS[nextRole]}» تغییر کند؟`)) {
      reload();
      return;
    }
    setActionError('');
    try {
      await api(`/api/users/${target.id}/role`, { method: 'POST', body: { role: nextRole } });
      reload();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  };

  const toggleActive = async (target: User) => {
    const deactivating = target.isActive;
    if (
      !window.confirm(
        deactivating
          ? `حساب «${target.fullName}» غیرفعال شود؟`
          : `حساب «${target.fullName}» دوباره فعال شود؟`,
      )
    ) {
      return;
    }
    setActionError('');
    try {
      if (deactivating) {
        await api(`/api/users/${target.id}`, { method: 'DELETE' });
      } else {
        await api(`/api/users/${target.id}`, { method: 'PATCH', body: { isActive: true } });
      }
      reload();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <div className="page-title">کاربران</div>
          <div className="page-desc">مدیریت اعضای سازمان و نقش‌های دسترسی</div>
        </div>
        {isAdmin ? (
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            <PlusIcon width={16} height={16} /> کاربر جدید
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
          placeholder="جستجو در نام، ایمیل یا کد پرسنلی…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select value={role} onChange={(event) => setRole(event.target.value)}>
          <option value="">همه نقش‌ها</option>
          {Object.entries(ROLE_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-ghost">
          جستجو
        </button>
        {data ? <span className="tiny muted">{toFa(data.total)} کاربر</span> : null}
      </form>

      {error ? <ErrorNote message={error} /> : null}
      {actionError ? <ErrorNote message={actionError} /> : null}
      {loading ? <Loading /> : null}

      {!loading && data ? (
        <div className="card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>کاربر</th>
                  <th>واحد / سمت</th>
                  <th>نقش</th>
                  <th>وضعیت</th>
                  <th>تعداد گزارش</th>
                  {isAdmin ? <th>مدیریت</th> : null}
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="row">
                        <Avatar name={item.fullName} url={item.avatarUrl} size="sm" />
                        <div>
                          <div className="small strong">{item.fullName}</div>
                          <div className="tiny muted" dir="ltr" style={{ textAlign: 'right' }}>
                            {item.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="small">
                      {item.department || '—'}
                      {item.jobTitle ? <div className="tiny muted">{item.jobTitle}</div> : null}
                    </td>
                    <td>
                      {isAdmin ? (
                        <select
                          value={item.role}
                          onChange={(event) => changeRole(item, event.target.value as Role)}
                          style={{ padding: '4px 8px', fontSize: 12 }}
                          disabled={item.id === user.id}
                        >
                          {Object.entries(ROLE_LABELS).map(([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Badge tone={ROLE_TONES[item.role]}>{ROLE_LABELS[item.role]}</Badge>
                      )}
                    </td>
                    <td>
                      <Badge tone={item.isActive ? 'green' : 'slate'}>
                        {item.isActive ? 'فعال' : 'غیرفعال'}
                      </Badge>
                    </td>
                    <td className="num small">{toFa(item._count?.reports ?? 0)}</td>
                    {isAdmin ? (
                      <td>
                        <button
                          type="button"
                          className={item.isActive ? 'link-btn danger' : 'link-btn'}
                          onClick={() => toggleActive(item)}
                          disabled={item.id === user.id}
                        >
                          {item.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {creating ? (
        <UserCreateModal onClose={() => setCreating(false)} onSaved={() => reload()} />
      ) : null}
    </div>
  );
}
