export type Role = 'ADMIN' | 'MANAGER' | 'CLIENT';
export type ProjectStatus = 'PLANNED' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'DONE' | 'CANCELLED';
export type Visibility = 'PRIVATE' | 'SHARED';
export type EventVisibility = 'PRIVATE' | 'PROJECT' | 'ORGANIZATION';
export type AttachmentKind = 'IMAGE' | 'VIDEO' | 'DOCUMENT';

export interface Tokens {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: string;
  refreshExpiresAt: string;
}

export interface User {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  phone?: string | null;
  nationalId?: string | null;
  employeeCode?: string | null;
  jobTitle?: string | null;
  department?: string | null;
  hireDate?: string | null;
  birthDate?: string | null;
  address?: string | null;
  avatarUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
  _count?: { reports: number; memberships?: number; tasksAssigned: number };
}

export type AuthUser = User;

export interface UserSummary {
  id: string;
  fullName: string;
  email?: string;
  avatarUrl?: string | null;
  role?: Role;
  jobTitle?: string | null;
  department?: string | null;
}

export interface ProjectMember {
  id: string;
  projectId: string;
  userId: string;
  roleOnProject: 'MANAGER' | 'MEMBER' | 'CLIENT';
  user: UserSummary;
}

export interface Project {
  id: string;
  code: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  priority: Priority;
  startDate: string | null;
  endDate: string | null;
  budget: number | null;
  location: string | null;
  progress: number;
  clientId: string | null;
  client: UserSummary | null;
  createdById: string;
  createdBy: { id: string; fullName: string };
  members: ProjectMember[];
  _count: { tasks: number; members: number; reports: number };
  tasks?: Task[];
  createdAt: string;
  updatedAt: string;
}

export interface TaskStep {
  id: string;
  taskId: string;
  title: string;
  description: string | null;
  isDone: boolean;
  sortOrder: number;
  dueDate: string | null;
  completedAt: string | null;
  completedById: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  parentId: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  assigneeId: string | null;
  startDate: string | null;
  dueDate: string | null;
  sortOrder: number;
  progress: number;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  assignee: UserSummary | null;
  createdBy: { id: string; fullName: string };
  steps: TaskStep[];
  _count?: { reports: number; subtasks: number };
  project?: { id: string; name: string; code: string };
  subtasks?: Task[];
  parent?: { id: string; title: string } | null;
}

export interface ReportAttachment {
  id: string;
  reportId: string;
  uploadedById: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  size: number;
  kind: AttachmentKind;
  url: string;
  createdAt: string;
}

export interface Report {
  id: string;
  authorId: string;
  reportDate: string;
  title: string;
  content: string;
  hoursWorked: number | null;
  progress: number | null;
  visibility: Visibility;
  projectId: string | null;
  taskId: string | null;
  stepId: string | null;
  createdAt: string;
  updatedAt: string;
  reportDateJalali: string;
  author: UserSummary;
  project: { id: string; name: string; code: string } | null;
  task: { id: string; title: string } | null;
  step: { id: string; title: string } | null;
  attachments: ReportAttachment[];
}

export interface HolidayItem {
  id: string;
  jalaliDate?: string;
  gregorianDate?: string;
  title: string;
  additionalDescription: string | null;
  isHoliday: boolean;
  isReligious: boolean;
  source: string;
}

export interface Milestone {
  type: 'PROJECT_START' | 'PROJECT_END' | 'TASK_DUE';
  title: string;
  projectId: string;
  projectName: string;
  refId: string;
  status: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string | null;
  startDate: string;
  endDate: string | null;
  allDay: boolean;
  color: string | null;
  visibility: EventVisibility;
  ownerId: string;
  projectId: string | null;
  createdAt: string;
  updatedAt: string;
  startDateJalali: string;
  endDateJalali: string | null;
  owner: { id: string; fullName: string };
  project: { id: string; name: string; code: string } | null;
}

export interface MonthDay {
  jalaliDate: string;
  gregorianDate: string;
  day: number;
  weekday: number;
  isFriday: boolean;
  isHoliday: boolean;
  holidays: HolidayItem[];
  events: CalendarEvent[];
  milestones: Milestone[];
}

export interface MonthData {
  year: number;
  month: number;
  monthName: string;
  daysInMonth: number;
  firstWeekday: number;
  today: { jalali: string; year: number; month: number; day: number };
  source: 'network' | 'builtin' | 'cache';
  fetchedDays: number;
  days: MonthDay[];
  holidays: HolidayItem[];
  events: CalendarEvent[];
}

export interface DashboardData {
  today: { jalali: string; year: number; month: number; day: number };
  projects: { total: number; byStatus: Record<string, number> };
  tasks: { total: number; open: number; overdue: number };
  reports: { visible: number; mineToday: number; myHoursThisMonth: number };
  people: Record<Role, number> | null;
  myTasks: {
    id: string;
    title: string;
    status: TaskStatus;
    dueDate: string | null;
    dueDateJalali: string | null;
    progress: number;
    project: { id: string; name: string; code: string };
  }[];
  recentReports: {
    id: string;
    reportDate: string;
    reportDateJalali: string;
    title: string;
    visibility: Visibility;
    author: { id: string; fullName: string; avatarUrl: string | null };
    project: { id: string; name: string; code: string } | null;
    task: { id: string; title: string } | null;
    _count: { attachments: number };
  }[];
  upcoming: {
    projectDeadlines: {
      id: string;
      name: string;
      code: string;
      endDate: string | null;
      endDateJalali: string | null;
      progress: number;
    }[];
    taskDeadlines: {
      id: string;
      title: string;
      dueDate: string | null;
      dueDateJalali: string | null;
      status: TaskStatus;
      project: { id: string; name: string };
    }[];
    eventCount: number;
  };
  weekly: { date: string; jalaliDate: string; reports: number; hours: number }[];
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
