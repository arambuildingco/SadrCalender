import type { ProjectStatus, Role, TaskStatus } from './types';

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'مدیر سیستم',
  MANAGER: 'مدیر پروژه',
  CLIENT: 'کارفرما',
};

export const ROLE_TONES: Record<Role, string> = {
  ADMIN: 'violet',
  MANAGER: 'blue',
  CLIENT: 'slate',
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  PLANNED: 'برنامه‌ریزی‌شده',
  ACTIVE: 'در جریان',
  ON_HOLD: 'متوقف',
  COMPLETED: 'تکمیل‌شده',
  CANCELLED: 'لغو‌شده',
};

export const PROJECT_STATUS_TONES: Record<ProjectStatus, string> = {
  PLANNED: 'slate',
  ACTIVE: 'green',
  ON_HOLD: 'amber',
  COMPLETED: 'blue',
  CANCELLED: 'red',
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: 'در انتظار',
  IN_PROGRESS: 'در حال انجام',
  BLOCKED: 'مسدود',
  DONE: 'انجام‌شده',
  CANCELLED: 'لغو‌شده',
};

export const TASK_STATUS_TONES: Record<TaskStatus, string> = {
  TODO: 'slate',
  IN_PROGRESS: 'blue',
  BLOCKED: 'red',
  DONE: 'green',
  CANCELLED: 'slate',
};

export const PRIORITY_LABELS: Record<string, string> = {
  LOW: 'کم',
  MEDIUM: 'متوسط',
  HIGH: 'زیاد',
  CRITICAL: 'بحرانی',
};

export const PRIORITY_TONES: Record<string, string> = {
  LOW: 'slate',
  MEDIUM: 'blue',
  HIGH: 'amber',
  CRITICAL: 'red',
};

export const VISIBILITY_LABELS: Record<string, string> = {
  PRIVATE: 'خصوصی',
  SHARED: 'اشتراکی',
  PROJECT: 'پروژه',
  ORGANIZATION: 'سازمانی',
};

export const PROJECT_ROLE_LABELS: Record<string, string> = {
  MANAGER: 'مدیر پروژه',
  MEMBER: 'عضو',
  CLIENT: 'کارفرما',
};

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} بایت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} کیلوبایت`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} مگابایت`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 }).format(value);
}

export function formatCurrency(value?: number | null): string {
  if (value === null || value === undefined) return '—';
  return `${new Intl.NumberFormat('fa-IR').format(value)} ریال`;
}
