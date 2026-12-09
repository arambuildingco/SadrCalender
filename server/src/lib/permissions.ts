import type { Role } from '../types/domain';

export const ROLES: Role[] = ['ADMIN', 'MANAGER', 'CLIENT'];

export const isManagerial = (role: string) => role === 'ADMIN' || role === 'MANAGER';

export function canAccessProject(
  user: { id: string; role: string },
  project: { createdById: string; clientId: string | null; members: { userId: string }[] },
): boolean {
  if (isManagerial(user.role)) return true;
  if (project.clientId === user.id) return true;
  if (project.createdById === user.id) return true;
  return project.members.some((member) => member.userId === user.id);
}

export function projectAccessWhere(user: { id: string; role: string }) {
  if (isManagerial(user.role)) return {};
  return {
    OR: [
      { clientId: user.id },
      { createdById: user.id },
      { members: { some: { userId: user.id } } },
    ],
  };
}
