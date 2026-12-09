export type Role = 'ADMIN' | 'MANAGER' | 'CLIENT';
export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'مدیر سیستم',
  MANAGER: 'مدیر پروژه',
  CLIENT: 'کارفرما',
};

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: Role;
  isActive: boolean;
}
