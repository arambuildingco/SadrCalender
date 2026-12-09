import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS } from '../lib/format';
import { formatJalaliLong } from '../lib/jalali';
import { Avatar } from './ui';
import {
  CalendarIcon,
  DashboardIcon,
  FolderIcon,
  LogoutIcon,
  MenuIcon,
  ReportIcon,
  TaskIcon,
  UserIcon,
  UsersIcon,
} from './icons';

const NAV_ITEMS = [
  { to: '/', label: 'داشبورد', icon: DashboardIcon, end: true, roles: ['ADMIN', 'MANAGER', 'CLIENT'] },
  { to: '/projects', label: 'پروژه‌ها', icon: FolderIcon, roles: ['ADMIN', 'MANAGER', 'CLIENT'] },
  { to: '/tasks', label: 'تسک‌ها', icon: TaskIcon, roles: ['ADMIN', 'MANAGER', 'CLIENT'] },
  { to: '/reports', label: 'گزارش‌های روزانه', icon: ReportIcon, roles: ['ADMIN', 'MANAGER', 'CLIENT'] },
  { to: '/calendar', label: 'تقویم شمسی', icon: CalendarIcon, roles: ['ADMIN', 'MANAGER', 'CLIENT'] },
  { to: '/users', label: 'کاربران', icon: UsersIcon, roles: ['ADMIN', 'MANAGER'] },
] as const;

const TITLES: Record<string, string> = {
  '/': 'داشبورد',
  '/projects': 'پروژه‌ها',
  '/tasks': 'تسک‌ها',
  '/reports': 'گزارش‌های روزانه',
  '/calendar': 'تقویم شمسی',
  '/users': 'کاربران',
  '/profile': 'پروفایل من',
};

function pageTitle(pathname: string): string {
  if (TITLES[pathname]) return TITLES[pathname];
  if (pathname.startsWith('/projects/')) return 'جزئیات پروژه';
  if (pathname.startsWith('/tasks/')) return 'جزئیات تسک';
  if (pathname.startsWith('/reports/')) return 'جزئیات گزارش';
  return 'سامانه گزارش';
}

export function Layout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  if (!user) return null;

  const items = NAV_ITEMS.filter((item) => (item.roles as readonly string[]).includes(user.role));
  const today = formatJalaliLong(new Date().toISOString());

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar${menuOpen ? ' open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">گ</div>
          <div>
            <div className="brand-title">سامانه گزارش پروژه</div>
            <div className="brand-sub">مدیریت پروژه و تقویم شمسی</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section">فضای کاری</div>
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={'end' in item ? item.end : false}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                <Icon />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
          <div className="nav-section">حساب من</div>
          <NavLink to="/profile" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            <UserIcon />
            <span>پروفایل</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <Avatar name={user.fullName} url={user.avatarUrl} size="sm" />
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">{user.fullName}</div>
              <div className="sidebar-user-role">{ROLE_LABELS[user.role]}</div>
            </div>
            <button type="button" className="sidebar-logout" onClick={handleSignOut} title="خروج">
              <LogoutIcon width={17} height={17} />
            </button>
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <button type="button" className="menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-label="منو">
            <MenuIcon width={18} height={18} />
          </button>
          <h1>{pageTitle(location.pathname)}</h1>
          <span className="topbar-sub">{today}</span>
        </header>
        <main className="page">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
