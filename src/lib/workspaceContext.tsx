import { createContext, useContext } from 'react';
import type {
  ActiveTimer,
  TaskPriority,
  TaskStatus,
  TimerMode,
  UserSettings,
} from '../types/workspace';

export interface WorkspaceActions {
  isVisitor: boolean;
  saveUserSettings: (
    uid: string,
    updates: Partial<
      Pick<
        UserSettings,
        | 'dailyGoalHours'
        | 'workdayStartHour'
        | 'workdayEndHour'
        | 'pomodoroMinutes'
        | 'shortBreakMinutes'
        | 'defaultCalendarId'
        | 'theme'
        | 'backgroundColor'
        | 'workspaceName'
        | 'fontPreset'
        | 'textColor'
        | 'backdropTextColor'
        | 'neonEnabled'
        | 'wallpaperEnabled'
        | 'rainEnabled'
        | 'wallpaperOpacity'
        | 'surfaceOpacity'
      >
    >
  ) => Promise<void>;
  createPerson: (
    uid: string,
    input: { name: string; email?: string; role?: string; color: string }
  ) => Promise<string>;
  updatePerson: (
    personId: string,
    input: { name: string; email?: string; role?: string; color: string }
  ) => Promise<void>;
  deletePerson: (personId: string) => Promise<void>;
  createProject: (
    uid: string,
    input: {
      name: string;
      color: string;
      client?: string;
      billable: boolean;
      hourlyRate?: number;
    }
  ) => Promise<string>;
  updateProject: (
    projectId: string,
    input: {
      name: string;
      color: string;
      client?: string;
      billable: boolean;
      hourlyRate?: number;
    }
  ) => Promise<void>;
  toggleArchiveProject: (projectId: string, archived: boolean) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  createTask: (
    uid: string,
    input: {
      title: string;
      notes?: string;
      status?: TaskStatus;
      priority?: TaskPriority;
      projectId?: string;
      assigneeId?: string;
      dueDate?: string;
      estimatedMinutes?: number;
    }
  ) => Promise<string>;
  updateTask: (
    taskId: string,
    input: {
      title: string;
      notes?: string;
      status: TaskStatus;
      priority: TaskPriority;
      projectId?: string;
      assigneeId?: string;
      dueDate?: string;
      estimatedMinutes?: number;
    }
  ) => Promise<void>;
  setTaskStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  setTaskPriority: (taskId: string, priority: TaskPriority) => Promise<void>;
  setTaskAssignee: (taskId: string, assigneeId: string) => Promise<void>;
  updateTaskInline: (
    taskId: string,
    updates: Partial<{
      title: string;
      projectId: string;
      dueDate: string;
      estimatedMinutes: number;
    }>
  ) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  startActiveTimer: (
    uid: string,
    input: {
      description: string;
      projectId?: string;
      taskId?: string;
      assigneeId?: string;
      billable: boolean;
      mode: TimerMode;
      targetMinutes: number;
    }
  ) => Promise<void>;
  updateActiveTimerMeta: (
    uid: string,
    input: {
      description: string;
      projectId?: string;
      taskId?: string;
      assigneeId?: string;
      billable: boolean;
      mode: TimerMode;
      targetMinutes: number;
    }
  ) => Promise<void>;
  stopAndSaveTimer: (
    uid: string,
    timer: ActiveTimer,
    overrideDescription?: string
  ) => Promise<string>;
  discardActiveTimer: (uid: string) => Promise<void>;
  createManualTimeEntry: (
    uid: string,
    input: {
      description: string;
      projectId?: string;
      taskId?: string;
      assigneeId?: string;
      startTime: string;
      endTime: string;
      billable: boolean;
    }
  ) => Promise<string>;
  updateTimeEntry: (
    entryId: string,
    input: {
      description: string;
      projectId?: string;
      taskId?: string;
      assigneeId?: string;
      startTime: string;
      endTime: string;
      billable: boolean;
    }
  ) => Promise<void>;
  updateTimeEntryInline: (
    entryId: string,
    updates: Partial<{
      description: string;
      projectId: string;
      assigneeId: string;
      billable: boolean;
    }>
  ) => Promise<void>;
  deleteTimeEntry: (entryId: string) => Promise<void>;
  seedStarterWorkspace: (uid: string) => Promise<void>;
}

const WorkspaceActionsContext = createContext<WorkspaceActions | null>(null);

export const WorkspaceActionsProvider = WorkspaceActionsContext.Provider;

export function useWorkspaceActions(): WorkspaceActions {
  const ctx = useContext(WorkspaceActionsContext);
  if (!ctx) {
    throw new Error('useWorkspaceActions must be used inside WorkspaceActionsProvider');
  }
  return ctx;
}
