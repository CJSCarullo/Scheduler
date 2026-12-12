import type { Timestamp } from 'firebase/firestore';

export const SCHEMA_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  PROJECT_NAME_MAX: 80,
  CLIENT_NAME_MAX: 80,
  PERSON_NAME_MAX: 80,
  PERSON_EMAIL_MAX: 120,
  PERSON_ROLE_MAX: 80,
  COLOR_PATTERN: /^#[0-9a-fA-F]{3,8}$/,
  HOURLY_RATE_MAX: 10000,
  TASK_TITLE_MAX: 160,
  TASK_NOTES_MAX: 2000,
  ESTIMATE_MINUTES_MAX: 1440,
  ENTRY_DESC_MAX: 200,
  DURATION_SECONDS_MAX: 86400,
  CALENDAR_ID_MAX: 256,
  ISO_MAX: 64,
  DATE_MAX: 32,
  POMODORO_MIN: 5,
  POMODORO_MAX: 120,
  WORKSPACE_NAME_MAX: 60,
  USERNAME_MIN: 2,
  USERNAME_MAX: 40,
  USERNAME_PATTERN: /^[a-z0-9_-]+$/,
} as const;

export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TimerMode = 'stopwatch' | 'pomodoro' | 'countdown';
export type AppTheme = 'light' | 'dark';
export type FontPreset =
  | 'jakarta'
  | 'outfit'
  | 'bricolage'
  | 'serif'
  | 'orbitron'
  | 'mono'
  | 'manrope'
  | 'jp';
export type NavTab = 'today' | 'tasks' | 'timer' | 'calendar' | 'projects' | 'code';

export interface Project {
  id: string;
  ownerId: string;
  name: string;
  color: string;
  client?: string;
  billable: boolean;
  hourlyRate?: number;
  archived: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Person {
  id: string;
  ownerId: string;
  name: string;
  email?: string;
  role?: string;
  color: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Task {
  id: string;
  ownerId: string;
  title: string;
  notes?: string;
  status: TaskStatus;
  priority: TaskPriority;
  projectId?: string;
  assigneeId?: string;
  dueDate?: string;
  estimatedMinutes?: number;
  totalTrackedSeconds: number;
  calendarEventId?: string;
  calendarId?: string;
  scheduledStart?: string;
  scheduledEnd?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TimeEntry {
  id: string;
  ownerId: string;
  description: string;
  projectId?: string;
  taskId?: string;
  assigneeId?: string;
  startTime: string;
  endTime: string;
  durationSeconds: number;
  billable: boolean;
  calendarEventId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ActiveTimer {
  ownerId: string;
  description: string;
  projectId?: string;
  taskId?: string;
  assigneeId?: string;
  startedAt: string;
  startedAtMs: number;
  billable: boolean;
  mode: TimerMode;
  targetMinutes: number;
  updatedAt?: Timestamp;
}

export interface UserSettings {
  ownerId: string;
  dailyGoalHours: number;
  workdayStartHour: number;
  workdayEndHour: number;
  pomodoroMinutes: number;
  shortBreakMinutes: number;
  defaultCalendarId: string;
  theme: AppTheme;
  backgroundColor?: string;
  workspaceName?: string;
  fontPreset?: FontPreset;
  textColor?: string;
  backdropTextColor?: string;
  neonEnabled?: boolean;
  wallpaperEnabled?: boolean;
  rainEnabled?: boolean;
  wallpaperOpacity?: number;
  surfaceOpacity?: number;
  updatedAt?: Timestamp;
}

export interface CalendarListItem {
  id: string;
  summary: string;
  primary?: boolean;
  backgroundColor?: string;
  accessRole?: string;
  timeZone?: string;
}

export interface CalendarAttendee {
  email: string;
  displayName?: string;
  responseStatus?: string;
}

export interface CalendarEventItem {
  id: string;
  calendarId: string;
  summary: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  status?: string;
  attendees?: CalendarAttendee[];
  start: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
}

export interface ConfirmRequest {
  title: string;
  description: string;
  details?: string[];
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

export interface EmployeeLink {
  id: string;
  employeeUid: string;
  workspaceOwnerId: string;
  displayName: string;
  username: string;
  authAlias: string;
  contactEmail?: string;
  role: string;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
