import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Calendar,
  CheckSquare,
  Clock,
  Code2,
  Eye,
  FolderKanban,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react';
import { AccessModeModal } from './components/AccessModeModal';
import { AuthGate } from './components/AuthGate';
import { type AppearanceState, BackgroundPicker } from './components/BackgroundPicker';
import { CalendarView } from './components/CalendarView';
import { ConfirmDialog } from './components/ConfirmDialog';

const CodeTabView = lazy(() =>
  import('./components/CodeTabView').then((m) => ({ default: m.CodeTabView }))
);
import { ErrorBoundary } from './components/ErrorBoundary';
import { LivePhtClock } from './components/LivePhtClock';
import { LiveTimerBar } from './components/LiveTimerBar';
import { LiveWallpaper } from './components/LiveWallpaper';
import { ProjectsView } from './components/ProjectsView';
import { TasksView } from './components/TasksView';
import { TimeLogView } from './components/TimeLogView';
import { TodayView } from './components/TodayView';
import {
  CalendarEventModal,
  ManualTimeModal,
  PersonModal,
  ProjectModal,
  TaskModal,
} from './components/WorkspaceModals';
import { applyAppearanceToDocument } from './lib/appearance';
import {
  employeePasswordSignIn,
  googleSignIn,
  initAuth,
  isOwnerUser,
  logout,
  OWNER_EMAIL,
  subscribeAccessToken,
} from './lib/firebase';
import * as firestoreService from './lib/firestoreService';
import {
  CalendarAuthError,
  createCalendarEvent,
  deleteCalendarEvent,
  listCalendarEvents,
  listCalendars,
  updateCalendarEvent,
} from './lib/googleCalendar';
import {
  formatTimeOfDay,
  getDayBoundsIso,
  getWeekDateKeys,
  toLocalDateKey,
} from './lib/timeFormat';
import { createVisitorSeedState, type VisitorWorkspaceData } from './lib/visitorDemo';
import { type WorkspaceActions, WorkspaceActionsProvider } from './lib/workspaceContext';
import {
  type ActiveTimer,
  type AppTheme,
  type CalendarAttendee,
  type CalendarEventItem,
  type CalendarListItem,
  type ConfirmRequest,
  type EmployeeLink,
  type NavTab,
  type Person,
  type Project,
  SCHEMA_LIMITS,
  type Task,
  type TimeEntry,
  type UserSettings,
} from './types/workspace';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'today', label: 'Today', icon: LayoutDashboard },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'timer', label: 'Time Log', icon: Clock },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'projects', label: 'Workspace', icon: FolderKanban },
  { id: 'code', label: 'Code', icon: Code2 },
];

const INITIAL_APPEARANCE: AppearanceState = {
  theme: 'dark',
  backgroundColor: '#050914',
  fontPreset: 'jakarta',
  textColor: 'default',
  backdropTextColor: '#38BDF8',
  neonEnabled: false,
  wallpaperEnabled: true,
  rainEnabled: true,
  wallpaperOpacity: 88,
  surfaceOpacity: 78,
};

function visitorId(prefix: string): string {
  return `${prefix}_vis_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [accessModalOpen, setAccessModalOpen] = useState(true);
  const [employeeLink, setEmployeeLink] = useState<EmployeeLink | null>(null);
  const [employeeLinkReady, setEmployeeLinkReady] = useState(false);
  const [employees, setEmployees] = useState<EmployeeLink[]>([]);

  // Visitor Mode (in-memory only, reverts cleanly on refresh)
  const [visitorMode, setVisitorMode] = useState(false);
  const [visitorData, setVisitorData] = useState<VisitorWorkspaceData>(() => createVisitorSeedState());

  const [appearance, setAppearance] = useState<AppearanceState>(INITIAL_APPEARANCE);
  const [workspaceName, setWorkspaceName] = useState('Cadence');
  const [editingBrand, setEditingBrand] = useState(false);
  const [brandDraft, setBrandDraft] = useState('Cadence');

  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Firestore synced workspace state (authenticated owner / employees)
  const [projects, setProjects] = useState<Project[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
  const [activeTimer, setActiveTimer] = useState<ActiveTimer | null>(null);
  const [settings, setSettings] = useState<UserSettings>(() =>
    firestoreService.DEFAULT_SETTINGS('pending')
  );

  // Google Calendar state
  const [calendars, setCalendars] = useState<CalendarListItem[]>([]);
  const [selectedCalendarId, setSelectedCalendarId] = useState('primary');
  const [anchorDateKey, setAnchorDateKey] = useState(() => toLocalDateKey(new Date()));
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);

  // Modals & notifications
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [manualTimeOpen, setManualTimeOpen] = useState(false);
  const [editingTimeEntry, setEditingTimeEntry] = useState<TimeEntry | null>(null);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [personModalOpen, setPersonModalOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [editingCalendarEvent, setEditingCalendarEvent] = useState<CalendarEventItem | null>(null);
  const [schedulingTask, setSchedulingTask] = useState<Task | null>(null);
  const [calendarInitialDateKey, setCalendarInitialDateKey] = useState<string | undefined>(undefined);

  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const appearanceSaveTimerRef = useRef<number | null>(null);
  const pendingAppearanceRef = useRef<Partial<AppearanceState>>({});

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Apply live appearance tokens (theme, font, neon glow, surface transparency)
  useEffect(() => {
    applyAppearanceToDocument({
      theme: appearance.theme,
      fontPreset: appearance.fontPreset,
      textColor: appearance.textColor,
      neonEnabled: appearance.neonEnabled,
      surfaceOpacity: appearance.surfaceOpacity,
    });
  }, [appearance]);

  // Firebase Auth & in-memory token subscription
  useEffect(() => {
    const unsubToken = subscribeAccessToken(setAccessToken);
    const unsubAuth = initAuth((u, tok) => {
      setUser(u);
      setAccessToken(tok);
      setAuthReady(true);
      if (u) {
        setVisitorMode(false);
        setAccessModalOpen(false);
      } else {
        setEmployeeLink(null);
        setEmployeeLinkReady(true);
      }
    });
    return () => {
      unsubToken();
      unsubAuth();
    };
  }, []);

  // Resolve whether the signed-in user is the verified owner or an active owner-created employee
  useEffect(() => {
    if (!authReady || !user) {
      setEmployeeLink(null);
      setEmployeeLinkReady(true);
      return;
    }
    let cancelled = false;
    setEmployeeLinkReady(false);
    void firestoreService
      .getEmployeeLink(user.uid)
      .then((link) => {
        if (cancelled) return;
        if (link && link.active === false) {
          setAuthError('This employee login has been paused by the workspace owner.');
          void logout();
          setAccessModalOpen(true);
          setEmployeeLink(null);
          setEmployeeLinkReady(true);
          return;
        }
        if (!link && !isOwnerUser(user)) {
          setAuthError(
            `Access denied. Only the owner (${OWNER_EMAIL}) or owner-created employees can sign in. Choose Visitor mode to explore.`
          );
          void logout();
          setAccessModalOpen(true);
          setEmployeeLink(null);
          setEmployeeLinkReady(true);
          return;
        }
        setEmployeeLink(link);
        setEmployeeLinkReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        if (!isOwnerUser(user)) {
          setAuthError(
            `Access denied. Only the owner (${OWNER_EMAIL}) or owner-created employees can sign in.`
          );
          void logout();
          setAccessModalOpen(true);
        }
        setEmployeeLink(null);
        setEmployeeLinkReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const workspaceOwnerId = user ? (employeeLink ? employeeLink.workspaceOwnerId : user.uid) : null;
  const uid = workspaceOwnerId;
  const isEmployee = Boolean(user && employeeLink);
  const isVisitor = visitorMode || !user;
  const isOwner = Boolean(!isVisitor && !isEmployee && isOwnerUser(user));
  const visibleNavItems = useMemo(
    () => (isOwner ? NAV_ITEMS : NAV_ITEMS.filter((item) => item.id !== 'code')),
    [isOwner]
  );

  useEffect(() => {
    if (!isOwner && activeTab === 'code') {
      setActiveTab('today');
    }
  }, [isOwner, activeTab]);

  // Firestore real-time workspace listeners when logged in (shared for Owner and Active Employees)
  useEffect(() => {
    if (!authReady || !employeeLinkReady || !uid || !user) {
      setProjects([]);
      setPeople([]);
      setTasks([]);
      setTimeEntries([]);
      setActiveTimer(null);
      setEmployees([]);
      return;
    }

    const unsubProjects = firestoreService.subscribeProjects(uid, setProjects);
    const unsubPeople = firestoreService.subscribePeople(uid, setPeople);
    const unsubTasks = firestoreService.subscribeTasks(uid, setTasks);
    const unsubEntries = firestoreService.subscribeTimeEntries(uid, setTimeEntries);
    const unsubTimer = firestoreService.subscribeActiveTimer(uid, setActiveTimer);
    const unsubEmployees = employeeLink
      ? () => undefined
      : firestoreService.subscribeEmployees(user.uid, setEmployees);

    void firestoreService.loadOrCreateSettings(uid).then((loaded) => {
      setSettings(loaded);
      setWorkspaceName(loaded.workspaceName || 'Cadence');
      setSelectedCalendarId(loaded.defaultCalendarId || 'primary');
      setAppearance({
        theme: loaded.theme || 'dark',
        backgroundColor: loaded.backgroundColor || '#050914',
        fontPreset: loaded.fontPreset || 'jakarta',
        textColor: loaded.textColor || 'default',
        backdropTextColor: loaded.backdropTextColor || '#38BDF8',
        neonEnabled: Boolean(loaded.neonEnabled),
        wallpaperEnabled: loaded.wallpaperEnabled ?? true,
        rainEnabled: loaded.rainEnabled ?? true,
        wallpaperOpacity: loaded.wallpaperOpacity ?? 88,
        surfaceOpacity: loaded.surfaceOpacity ?? 78,
      });
    });

    return () => {
      unsubProjects();
      unsubPeople();
      unsubTasks();
      unsubEntries();
      unsubTimer();
      unsubEmployees();
    };
  }, [authReady, employeeLinkReady, uid, user, employeeLink]);

  useEffect(() => {
    return () => {
      if (appearanceSaveTimerRef.current) {
        window.clearTimeout(appearanceSaveTimerRef.current);
      }
    };
  }, []);

  // Fetch Google Calendar list + events when accessToken is available (and not in Visitor preview)
  const loadGoogleCalendarData = useCallback(async () => {
    if (!accessToken || isVisitor) return;
    setCalendarLoading(true);
    setCalendarError(null);
    try {
      const cals = await listCalendars();
      setCalendars(cals);
      const targetCal =
        cals.some((c) => c.id === selectedCalendarId)
          ? selectedCalendarId
          : cals.find((c) => c.primary)?.id || 'primary';
      if (targetCal !== selectedCalendarId) {
        setSelectedCalendarId(targetCal);
      }

      const weekKeys = getWeekDateKeys(anchorDateKey);
      const { timeMin } = getDayBoundsIso(weekKeys[0]);
      const { timeMax } = getDayBoundsIso(weekKeys[6]);
      const evs = await listCalendarEvents(targetCal, timeMin, timeMax);
      setCalendarEvents(evs);
    } catch (err) {
      if (err instanceof CalendarAuthError) {
        setCalendarError(err.message);
      } else {
        setCalendarError(
          err instanceof Error ? err.message : 'Unable to load Google Calendar events.'
        );
      }
    } finally {
      setCalendarLoading(false);
    }
  }, [accessToken, isVisitor, selectedCalendarId, anchorDateKey]);

  useEffect(() => {
    if (accessToken && !isVisitor) {
      void loadGoogleCalendarData();
    } else {
      setCalendarEvents([]);
      setCalendars([]);
    }
  }, [accessToken, isVisitor, loadGoogleCalendarData]);

  const todayCalendarEvents = useMemo(() => {
    const todayKey = toLocalDateKey(new Date());
    return calendarEvents.filter((ev) => {
      const s = ev.start.dateTime || ev.start.date;
      if (!s) return false;
      const dk = ev.start.date ? ev.start.date : toLocalDateKey(new Date(s));
      return dk === todayKey;
    });
  }, [calendarEvents]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await googleSignIn();
      setVisitorMode(false);
      setAccessModalOpen(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in was cancelled or failed.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleEmployeePasswordSignIn = async (identifier: string, password: string) => {
    setAuthError(null);
    await employeePasswordSignIn(identifier, password);
    setVisitorMode(false);
    setAccessModalOpen(false);
    notify('Signed in with employee password.');
  };

  const handleSignOut = async () => {
    await logout();
    setVisitorMode(false);
    setAccessModalOpen(true);
    notify('Signed out.');
  };

  const handleEnterVisitorMode = () => {
    setVisitorData(createVisitorSeedState());
    setVisitorMode(true);
    setAccessModalOpen(false);
    setWorkspaceName('Cadence Studio');
    setAppearance(INITIAL_APPEARANCE);
    notify('Visitor mode active — you can add & explore, changes revert on refresh.');
  };

  const handleResetVisitorSession = () => {
    setVisitorData(createVisitorSeedState());
    setWorkspaceName('Cadence Studio');
    setAppearance(INITIAL_APPEARANCE);
    notify('Visitor session reset to original demo data.');
  };

  // Debounced Firestore persistence for sliders/color wheel when logged in; ephemeral preview in Visitor Mode
  const handleAppearanceChange = useCallback(
    (patch: Partial<AppearanceState>) => {
      setAppearance((prev) => ({ ...prev, ...patch }));
      if (isVisitor) {
        setVisitorData((prev) => ({
          ...prev,
          settings: { ...prev.settings, ...patch },
        }));
        return;
      }

      setSettings((prev) => ({ ...prev, ...patch }));
      if (!uid) return;
      pendingAppearanceRef.current = { ...pendingAppearanceRef.current, ...patch };
      if (appearanceSaveTimerRef.current) {
        window.clearTimeout(appearanceSaveTimerRef.current);
      }
      appearanceSaveTimerRef.current = window.setTimeout(() => {
        const toSave = { ...pendingAppearanceRef.current };
        pendingAppearanceRef.current = {};
        void firestoreService.saveUserSettings(uid, toSave);
      }, 900);
    },
    [isVisitor, uid]
  );

  const handleToggleTheme = () => {
    const next: AppTheme = appearance.theme === 'dark' ? 'light' : 'dark';
    handleAppearanceChange({ theme: next });
  };

  const commitBrandEdit = () => {
    setEditingBrand(false);
    if (isVisitor) {
      notify('Visitor mode can add & explore only. Log in to edit workspace title.');
      return;
    }
    const clean = brandDraft.trim().slice(0, SCHEMA_LIMITS.WORKSPACE_NAME_MAX) || 'Cadence';
    setWorkspaceName(clean);
    setSettings((prev) => ({ ...prev, workspaceName: clean }));
    if (uid) {
      void firestoreService.saveUserSettings(uid, { workspaceName: clean });
    }
  };

  // Unified Workspace Actions: Full Firestore edits for Owner/Employees vs In-Memory Add-Only for Visitors
  const workspaceActions = useMemo<WorkspaceActions>(() => {
    const blockVisitorEdit = () => {
      notify('Visitor mode can add & explore only. Log in as owner or employee to edit or save changes.');
    };

    if (!isVisitor) {
      return {
        isVisitor: false,
        saveUserSettings: firestoreService.saveUserSettings,
        createPerson: firestoreService.createPerson,
        updatePerson: firestoreService.updatePerson,
        deletePerson: firestoreService.deletePerson,
        createProject: firestoreService.createProject,
        updateProject: firestoreService.updateProject,
        toggleArchiveProject: firestoreService.toggleArchiveProject,
        deleteProject: firestoreService.deleteProject,
        createTask: firestoreService.createTask,
        updateTask: firestoreService.updateTask,
        setTaskStatus: firestoreService.setTaskStatus,
        setTaskPriority: firestoreService.setTaskPriority,
        setTaskAssignee: firestoreService.setTaskAssignee,
        updateTaskInline: firestoreService.updateTaskInline,
        deleteTask: firestoreService.deleteTask,
        startActiveTimer: firestoreService.startActiveTimer,
        updateActiveTimerMeta: firestoreService.updateActiveTimerMeta,
        stopAndSaveTimer: firestoreService.stopAndSaveTimer,
        discardActiveTimer: firestoreService.discardActiveTimer,
        createManualTimeEntry: firestoreService.createManualTimeEntry,
        updateTimeEntry: firestoreService.updateTimeEntry,
        updateTimeEntryInline: firestoreService.updateTimeEntryInline,
        deleteTimeEntry: firestoreService.deleteTimeEntry,
        seedStarterWorkspace: firestoreService.seedStarterWorkspace,
      };
    }

    return {
      isVisitor: true,
      saveUserSettings: async () => {
        blockVisitorEdit();
      },
      createPerson: async (_uid, input) => {
        const cleanName = input.name.trim().slice(0, SCHEMA_LIMITS.PERSON_NAME_MAX);
        if (!cleanName) throw new Error('Person name is required.');
        const id = visitorId('person');
        setVisitorData((prev) => ({
          ...prev,
          people: [
            ...prev.people,
            {
              id,
              ownerId: 'visitor',
              name: cleanName,
              email: (input.email ?? '').trim().slice(0, SCHEMA_LIMITS.PERSON_EMAIL_MAX),
              role: (input.role ?? '').trim().slice(0, SCHEMA_LIMITS.PERSON_ROLE_MAX),
              color: SCHEMA_LIMITS.COLOR_PATTERN.test(input.color) ? input.color : '#2563EB',
            },
          ].sort((a, b) => a.name.localeCompare(b.name)),
        }));
        return id;
      },
      updatePerson: async () => {
        blockVisitorEdit();
      },
      deletePerson: async () => {
        blockVisitorEdit();
      },
      createProject: async (_uid, input) => {
        const cleanName = input.name.trim().slice(0, SCHEMA_LIMITS.PROJECT_NAME_MAX);
        if (!cleanName) throw new Error('Project name is required.');
        const id = visitorId('proj');
        setVisitorData((prev) => ({
          ...prev,
          projects: [
            ...prev.projects,
            {
              id,
              ownerId: 'visitor',
              name: cleanName,
              color: SCHEMA_LIMITS.COLOR_PATTERN.test(input.color) ? input.color : '#2563EB',
              client: (input.client ?? '').trim().slice(0, SCHEMA_LIMITS.CLIENT_NAME_MAX),
              billable: Boolean(input.billable),
              hourlyRate: Math.min(SCHEMA_LIMITS.HOURLY_RATE_MAX, Math.max(0, Number(input.hourlyRate || 0))),
              archived: false,
            },
          ].sort((a, b) => a.name.localeCompare(b.name)),
        }));
        return id;
      },
      updateProject: async () => {
        blockVisitorEdit();
      },
      toggleArchiveProject: async () => {
        blockVisitorEdit();
      },
      deleteProject: async () => {
        blockVisitorEdit();
      },
      createTask: async (_uid, input) => {
        const cleanTitle = input.title.trim().slice(0, SCHEMA_LIMITS.TASK_TITLE_MAX);
        if (!cleanTitle) throw new Error('Task title is required.');
        const id = visitorId('task');
        setVisitorData((prev) => ({
          ...prev,
          tasks: [
            {
              id,
              ownerId: 'visitor',
              title: cleanTitle,
              notes: (input.notes ?? '').trim().slice(0, SCHEMA_LIMITS.TASK_NOTES_MAX),
              status: input.status || 'todo',
              priority: input.priority || 'medium',
              projectId: input.projectId || '',
              assigneeId: input.assigneeId || '',
              dueDate: input.dueDate || '',
              estimatedMinutes: Math.min(
                SCHEMA_LIMITS.ESTIMATE_MINUTES_MAX,
                Math.max(0, Number(input.estimatedMinutes || 0))
              ),
              totalTrackedSeconds: 0,
            },
            ...prev.tasks,
          ],
        }));
        return id;
      },
      updateTask: async () => {
        blockVisitorEdit();
      },
      setTaskStatus: async () => {
        blockVisitorEdit();
      },
      setTaskPriority: async () => {
        blockVisitorEdit();
      },
      setTaskAssignee: async () => {
        blockVisitorEdit();
      },
      updateTaskInline: async () => {
        blockVisitorEdit();
      },
      deleteTask: async () => {
        blockVisitorEdit();
      },
      startActiveTimer: async (_uid, input) => {
        const now = new Date();
        setVisitorData((prev) => ({
          ...prev,
          activeTimer: {
            ownerId: 'visitor',
            description: input.description.trim().slice(0, SCHEMA_LIMITS.ENTRY_DESC_MAX) || 'Focused work',
            projectId: input.projectId || '',
            taskId: input.taskId || '',
            assigneeId: input.assigneeId || '',
            startedAt: now.toISOString(),
            startedAtMs: now.getTime(),
            billable: Boolean(input.billable),
            mode: input.mode,
            targetMinutes: Math.min(240, Math.max(0, Number(input.targetMinutes || 0))),
          },
        }));
      },
      updateActiveTimerMeta: async (_uid, input) => {
        setVisitorData((prev) => {
          if (!prev.activeTimer) return prev;
          return {
            ...prev,
            activeTimer: {
              ...prev.activeTimer,
              description: input.description.trim().slice(0, SCHEMA_LIMITS.ENTRY_DESC_MAX) || 'Focused work',
              projectId: input.projectId || '',
              taskId: input.taskId || '',
              assigneeId: input.assigneeId || '',
              billable: Boolean(input.billable),
            },
          };
        });
      },
      stopAndSaveTimer: async (_uid, timer, overrideDescription) => {
        const id = visitorId('entry');
        const now = new Date();
        const durationSeconds = Math.min(
          SCHEMA_LIMITS.DURATION_SECONDS_MAX,
          Math.max(1, Math.round((now.getTime() - timer.startedAtMs) / 1000))
        );
        const cleanDesc =
          (overrideDescription ?? timer.description).trim().slice(0, SCHEMA_LIMITS.ENTRY_DESC_MAX) ||
          'Focused work';
        setVisitorData((prev) => ({
          ...prev,
          activeTimer: null,
          timeEntries: [
            {
              id,
              ownerId: 'visitor',
              description: cleanDesc,
              projectId: timer.projectId || '',
              taskId: timer.taskId || '',
              assigneeId: timer.assigneeId || '',
              startTime: timer.startedAt,
              endTime: now.toISOString(),
              durationSeconds,
              billable: Boolean(timer.billable),
            },
            ...prev.timeEntries,
          ],
        }));
        return id;
      },
      discardActiveTimer: async () => {
        setVisitorData((prev) => ({ ...prev, activeTimer: null }));
      },
      createManualTimeEntry: async (_uid, input) => {
        const startMs = new Date(input.startTime).getTime();
        const endMs = new Date(input.endTime).getTime();
        if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
          throw new Error('End time must be after start time.');
        }
        const durationSeconds = Math.min(
          SCHEMA_LIMITS.DURATION_SECONDS_MAX,
          Math.max(1, Math.round((endMs - startMs) / 1000))
        );
        const cleanDesc = input.description.trim().slice(0, SCHEMA_LIMITS.ENTRY_DESC_MAX);
        if (!cleanDesc) throw new Error('Description is required.');
        const id = visitorId('entry');
        setVisitorData((prev) => ({
          ...prev,
          timeEntries: [
            {
              id,
              ownerId: 'visitor',
              description: cleanDesc,
              projectId: input.projectId || '',
              taskId: input.taskId || '',
              assigneeId: input.assigneeId || '',
              startTime: new Date(startMs).toISOString(),
              endTime: new Date(endMs).toISOString(),
              durationSeconds,
              billable: Boolean(input.billable),
            },
            ...prev.timeEntries,
          ],
        }));
        return id;
      },
      updateTimeEntry: async () => {
        blockVisitorEdit();
      },
      updateTimeEntryInline: async () => {
        blockVisitorEdit();
      },
      deleteTimeEntry: async () => {
        blockVisitorEdit();
      },
      seedStarterWorkspace: async () => {
        setVisitorData(createVisitorSeedState());
      },
    };
  }, [isVisitor, notify]);

  // Explicit User Confirmation wrapper for Google Calendar creates & updates
  const handleRequestCalendarSave = (payload: {
    mode: 'create' | 'update';
    calendarId: string;
    eventId?: string;
    summary: string;
    description: string;
    location: string;
    startIso: string;
    endIso: string;
    attendees: CalendarAttendee[];
    linkedTask?: Task | null;
  }) => {
    if (isVisitor) {
      notify('Visitor mode can add & explore only. Log in to edit Google Calendar.');
      return;
    }
    const calName =
      calendars.find((c) => c.id === payload.calendarId)?.summary || payload.calendarId;
    const timeSummary = `${toLocalDateKey(new Date(payload.startIso))} · ${formatTimeOfDay(payload.startIso)} – ${formatTimeOfDay(payload.endIso)} (PHT)`;

    setConfirmRequest({
      title:
        payload.mode === 'create'
          ? 'Create Google Calendar Event?'
          : 'Update Google Calendar Event?',
      description:
        payload.mode === 'create'
          ? `Add "${payload.summary}" to your Google Calendar (${calName})?`
          : `Update "${payload.summary}" on your Google Calendar (${calName})?`,
      details: [
        `Event: ${payload.summary}`,
        `Time: ${timeSummary}`,
        ...(payload.attendees.length > 0
          ? [`Guests: ${payload.attendees.map((a) => a.displayName || a.email).join(', ')}`]
          : []),
        ...(payload.location ? [`Location: ${payload.location}`] : []),
      ],
      confirmLabel: payload.mode === 'create' ? 'Create Event' : 'Save Update',
      onConfirm: async () => {
        if (payload.mode === 'create') {
          const created = await createCalendarEvent(payload.calendarId, {
            summary: payload.summary,
            description: payload.description,
            location: payload.location,
            startIso: payload.startIso,
            endIso: payload.endIso,
            attendees: payload.attendees,
          });
          if (payload.linkedTask) {
            await firestoreService.updateTaskCalendarLink(payload.linkedTask.id, {
              calendarEventId: created.id,
              calendarId: payload.calendarId,
              scheduledStart: payload.startIso,
              scheduledEnd: payload.endIso,
              dueDate: toLocalDateKey(new Date(payload.startIso)),
            });
          }
          notify('Google Calendar event created.');
        } else if (payload.eventId) {
          await updateCalendarEvent(payload.calendarId, payload.eventId, {
            summary: payload.summary,
            description: payload.description,
            location: payload.location,
            startIso: payload.startIso,
            endIso: payload.endIso,
            attendees: payload.attendees,
          });
          notify('Google Calendar event updated.');
        }
        await loadGoogleCalendarData();
      },
    });
  };

  // Explicit User Confirmation wrapper for Google Calendar deletes
  const handleRequestCalendarDelete = (ev: CalendarEventItem) => {
    if (isVisitor) {
      notify('Visitor mode can add & explore only. Log in to delete Google Calendar events.');
      return;
    }
    setConfirmRequest({
      title: 'Delete Google Calendar Event?',
      description: `Permanently delete "${ev.summary}" from Google Calendar? This action cannot be undone.`,
      details: [
        `Event: ${ev.summary}`,
        ev.start.dateTime
          ? `Start: ${toLocalDateKey(new Date(ev.start.dateTime))} ${formatTimeOfDay(ev.start.dateTime)} PHT`
          : `Date: ${ev.start.date || 'Scheduled'}`,
      ],
      confirmLabel: 'Delete Event',
      destructive: true,
      onConfirm: async () => {
        await deleteCalendarEvent(ev.calendarId, ev.id);
        notify('Google Calendar event deleted.');
        await loadGoogleCalendarData();
      },
    });
  };

  // Explicit confirmation for pushing a logged time entry to Google Calendar
  const handlePushTimeEntryToCalendar = (entry: TimeEntry) => {
    if (isVisitor) {
      notify('Visitor mode can add & explore only. Log in to sync with Google Calendar.');
      return;
    }
    const calId = selectedCalendarId || 'primary';
    const calName = calendars.find((c) => c.id === calId)?.summary || calId;
    setConfirmRequest({
      title: 'Log Time Session to Google Calendar?',
      description: `Create a calendar event for "${entry.description}" on ${calName}?`,
      details: [
        `Title: ${entry.description}`,
        `Time: ${toLocalDateKey(new Date(entry.startTime))} · ${formatTimeOfDay(entry.startTime)} – ${formatTimeOfDay(entry.endTime)} (PHT)`,
      ],
      confirmLabel: 'Add to Calendar',
      onConfirm: async () => {
        const created = await createCalendarEvent(calId, {
          summary: entry.description,
          description: `Logged time entry from ${workspaceName}.`,
          startIso: entry.startTime,
          endIso: entry.endTime,
        });
        await firestoreService.linkTimeEntryCalendar(entry.id, created.id);
        notify('Time entry added to Google Calendar.');
        await loadGoogleCalendarData();
      },
    });
  };

  const openScheduleTask = (task: Task) => {
    if (isVisitor) {
      notify('Visitor mode can add & explore only. Log in to schedule on Google Calendar.');
      return;
    }
    if (!accessToken) {
      notify('Connect Google Calendar to schedule tasks.');
      setActiveTab('calendar');
      return;
    }
    setSchedulingTask(task);
    setEditingCalendarEvent(null);
    setCalendarInitialDateKey(task.dueDate || toLocalDateKey(new Date()));
    setCalendarModalOpen(true);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-300">
          Loading workspace...
        </div>
      </div>
    );
  }

  if (!user && !visitorMode) {
    return (
      <>
        <AuthGate
          onOpenAccessModal={() => {
            setAuthError(null);
            setAccessModalOpen(true);
          }}
          onEnterVisitor={handleEnterVisitorMode}
          theme={appearance.theme}
          backdropTextColor={appearance.backdropTextColor}
          onToggleTheme={handleToggleTheme}
        />
        <AccessModeModal
          open={accessModalOpen}
          onClose={() => setAccessModalOpen(false)}
          isSigningIn={isSigningIn}
          error={authError}
          onGoogleSignIn={handleSignIn}
          onPasswordSignIn={handleEmployeePasswordSignIn}
          onEnterVisitor={handleEnterVisitorMode}
          onSignOut={handleSignOut}
        />
      </>
    );
  }

  const effectiveUid = isVisitor ? 'visitor' : uid!;
  const effectiveProjects = isVisitor ? visitorData.projects : projects;
  const effectivePeople = isVisitor ? visitorData.people : people;
  const effectiveTasks = isVisitor ? visitorData.tasks : tasks;
  const effectiveTimeEntries = isVisitor ? visitorData.timeEntries : timeEntries;
  const effectiveActiveTimer = isVisitor ? visitorData.activeTimer : activeTimer;
  const effectiveSettings = isVisitor ? visitorData.settings : settings;
  const activeNavLabel = visibleNavItems.find((n) => n.id === activeTab)?.label || 'Today';
  const displayWorkspaceTitle = isVisitor ? 'Cadence Studio' : workspaceName;
  const signedInDisplayName = user
    ? employeeLink?.displayName || user.displayName || user.email || 'Workspace User'
    : null;

  return (
    <WorkspaceActionsProvider value={workspaceActions}>
      <div className="relative min-h-screen text-slate-900 dark:text-slate-100 flex">
        {/* Live Japanese Script Digital Rain Backdrop + Color Controls */}
        <LiveWallpaper
          theme={appearance.theme}
          backgroundColor={appearance.backgroundColor}
          backdropTextColor={appearance.backdropTextColor}
          wallpaperEnabled={appearance.wallpaperEnabled}
          rainEnabled={appearance.rainEnabled}
          wallpaperOpacity={appearance.wallpaperOpacity}
        />

        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 z-20 cadence-surface border-r border-slate-200/80 dark:border-slate-700/80">
          <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200/70 dark:border-slate-800/80">
            {editingBrand && !isVisitor ? (
              <input
                type="text"
                autoFocus
                maxLength={SCHEMA_LIMITS.WORKSPACE_NAME_MAX}
                value={brandDraft}
                onChange={(e) => setBrandDraft(e.target.value)}
                onBlur={commitBrandEdit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitBrandEdit();
                  if (e.key === 'Escape') setEditingBrand(false);
                }}
                className="w-full px-2 py-1 text-base font-bold font-display cadence-surface-subtle border border-blue-500 rounded text-slate-900 dark:text-slate-100"
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (isVisitor) {
                    notify('Visitor mode can add & explore only. Log in to edit workspace title.');
                    return;
                  }
                  setBrandDraft(workspaceName);
                  setEditingBrand(true);
                }}
                title={isVisitor ? 'Log in to edit workspace title' : 'Click to edit workspace title'}
                className="text-lg font-bold tracking-tight font-display cadence-neon-text whitespace-nowrap truncate text-left"
              >
                {displayWorkspaceTitle}
              </button>
            )}
          </div>

          {/* Always-on PHT Clock in Sidebar */}
          <div className="px-4 pt-4">
            <LivePhtClock />
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Workspace navigation">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-50/80 dark:bg-blue-950/60 text-blue-700 dark:text-cyan-300 cadence-neon-text'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-200/70 dark:border-slate-800/80 space-y-3">
            {isVisitor ? (
              <>
                <div className="p-2.5 rounded-lg cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 space-y-1">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Visitor Mode (Explore &amp; Add)
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Temporary session — changes revert when the page refreshes.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAuthError(null);
                    setAccessModalOpen(true);
                  }}
                  className="w-full py-2 px-3 inline-flex items-center justify-center gap-2 text-xs font-semibold text-zinc-950 bg-[#39ff14] hover:bg-[#32e612] rounded-lg transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{user ? 'Exit Visitor (Owner Mode)' : 'Log In (Owner / Staff)'}</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetVisitorSession}
                    className="flex-1 py-2 px-2.5 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-200/50 dark:hover:bg-slate-800/60 rounded-lg transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Demo</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleTheme}
                    aria-label={appearance.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                    className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 border border-slate-200/80 dark:border-slate-700/80 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800/60 shrink-0"
                  >
                    {appearance.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  </button>
                </div>
              </>
            ) : (
              <>
                {!accessToken && !isEmployee && (
                  <button
                    type="button"
                    onClick={() => void handleSignIn()}
                    className="w-full py-2 px-3 text-xs font-medium text-blue-700 dark:text-cyan-300 bg-blue-50/80 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-950/80 border border-blue-200 dark:border-blue-800 rounded-lg transition-colors"
                  >
                    Connect Google Calendar
                  </button>
                )}

                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {signedInDisplayName}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {isEmployee ? `Employee · ${employeeLink?.username}` : user?.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleTheme}
                    aria-label={appearance.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                    className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800/60 shrink-0"
                  >
                    {appearance.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setAccessModalOpen(true);
                    }}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-200/50 dark:hover:bg-slate-800/60 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Access Mode</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-200/50 dark:hover:bg-slate-800/60 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/50"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative w-64 max-w-full cadence-surface border-r border-slate-200/80 dark:border-slate-700/80 flex flex-col z-10">
              <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200/70 dark:border-slate-800/80">
                <span className="text-lg font-bold font-display cadence-neon-text truncate">
                  {displayWorkspaceTitle}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation"
                  className="p-1.5 text-slate-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="px-3 pt-3">
                <LivePhtClock />
              </div>
              <nav className="flex-1 p-3 space-y-1">
                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                        active
                          ? 'bg-blue-50/80 dark:bg-blue-950/60 text-blue-700 dark:text-cyan-300'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
              <div className="p-4 border-t border-slate-200/70 dark:border-slate-800/80 space-y-2">
                <button
                  type="button"
                  onClick={handleToggleTheme}
                  className="w-full py-2 text-xs font-medium border border-slate-200/80 dark:border-slate-700/80 rounded-lg"
                >
                  {appearance.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                </button>
                {isVisitor ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setAuthError(null);
                        setAccessModalOpen(true);
                      }}
                      className="w-full py-2 text-xs font-semibold text-zinc-950 bg-[#39ff14] rounded-lg"
                    >
                      {user ? 'Exit Visitor Mode' : 'Log In (Owner / Staff)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleResetVisitorSession();
                        setMobileMenuOpen(false);
                      }}
                      className="w-full py-2 text-xs font-medium border border-slate-200/80 dark:border-slate-700/80 rounded-lg"
                    >
                      Reset Visitor Demo
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setAuthError(null);
                        setAccessModalOpen(true);
                      }}
                      className="w-full py-2 text-xs font-medium border border-slate-200/80 dark:border-slate-700/80 rounded-lg"
                    >
                      Choose Access Mode
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="w-full py-2 text-xs font-medium text-red-600 dark:text-red-400 border border-slate-200/80 dark:border-slate-700/80 rounded-lg"
                    >
                      Sign Out
                    </button>
                  </>
                )}
              </div>
            </aside>
          </div>
        )}

        {/* Main Content Shell */}
        <div className="relative z-10 flex-1 lg:pl-64 flex flex-col min-w-0">
          {/* Top Bar (z-30 & non-overlapping responsive zones) */}
          <header className="relative z-30 h-16 cadence-surface border-b border-slate-200/80 dark:border-slate-700/80 px-4 sm:px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 shrink-0 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation"
                className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800/60 shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
              <h1 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100 cadence-neon-text whitespace-nowrap shrink-0">
                {activeNavLabel}
              </h1>
              <div className="hidden sm:block lg:hidden shrink-0">
                <LivePhtClock compact />
              </div>
            </div>

            {/* Wide desktop horizontal links (hidden below xl to guarantee zero overlap with PHT clock & buttons) */}
            <nav className="hidden xl:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300 min-w-0">
              {visibleNavItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    activeTab === item.id
                      ? 'border-blue-600 dark:border-cyan-400 text-slate-900 dark:text-slate-100 cadence-neon-text'
                      : 'border-transparent hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              <BackgroundPicker appearance={appearance} onChange={handleAppearanceChange} />

              {isVisitor ? (
                <>
                  <button
                    type="button"
                    onClick={handleResetVisitorSession}
                    title="Visitor mode active (unsaved). Click to reset demo items."
                    className="hidden md:inline-flex h-9 px-3 items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50/90 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Visitors</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setAccessModalOpen(true);
                    }}
                    className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-950 bg-[#39ff14] hover:bg-[#32e612] rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Log In</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleEnterVisitorMode}
                    title="Preview limited Visitor mode (add & explore only, reverts on refresh)"
                    className="hidden sm:inline-flex h-9 px-3 items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cadence-surface-subtle hover:bg-slate-200/70 dark:hover:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Visitors</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setAccessModalOpen(true);
                    }}
                    title="Open Choose Access Mode"
                    className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cadence-surface-subtle hover:bg-slate-200/70 dark:hover:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <LogIn className="w-3.5 h-3.5 text-[#22c55e] dark:text-[#39ff14]" />
                    <span className="hidden md:inline">Log In</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  setEditingTask(null);
                  setTaskModalOpen(true);
                }}
                className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Task</span>
              </button>
            </div>
          </header>

          {/* Tablet / Mobile Navigation Strip (prevents header overcrowding below lg) */}
          <nav
            aria-label="Tablet and mobile navigation"
            className="lg:hidden cadence-surface border-b border-slate-200/70 dark:border-slate-700/70 px-4 py-1.5 flex items-center gap-1.5 overflow-x-auto"
          >
            {visibleNavItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Persistent Live Timer Bar */}
          <LiveTimerBar
            uid={effectiveUid}
            activeTimer={effectiveActiveTimer}
            projects={effectiveProjects}
            tasks={effectiveTasks}
            people={effectivePeople}
            defaultPomodoroMinutes={effectiveSettings.pomodoroMinutes}
            onOpenManualEntry={() => {
              setEditingTimeEntry(null);
              setManualTimeOpen(true);
            }}
            onNotify={notify}
          />

          {/* Workspace Viewport */}
          <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
            {activeTab === 'today' && (
              <TodayView
                uid={effectiveUid}
                tasks={effectiveTasks}
                projects={effectiveProjects}
                people={effectivePeople}
                timeEntries={effectiveTimeEntries}
                activeTimer={effectiveActiveTimer}
                settings={effectiveSettings}
                calendarEvents={todayCalendarEvents}
                calendarLoading={calendarLoading}
                calendarError={calendarError}
                hasCalendarToken={Boolean(accessToken) && !isVisitor}
                onReconnectCalendar={() => void handleSignIn()}
                onRefreshCalendar={() => void loadGoogleCalendarData()}
                onNewTaskModal={() => {
                  setEditingTask(null);
                  setTaskModalOpen(true);
                }}
                onEditTask={(t) => {
                  setEditingTask(t);
                  setTaskModalOpen(true);
                }}
                onScheduleTask={openScheduleTask}
                onAddPerson={() => {
                  setEditingPerson(null);
                  setPersonModalOpen(true);
                }}
                onNewCalendarEvent={() => {
                  setEditingCalendarEvent(null);
                  setSchedulingTask(null);
                  setCalendarInitialDateKey(toLocalDateKey(new Date()));
                  setCalendarModalOpen(true);
                }}
                onEditCalendarEvent={(ev) => {
                  setEditingCalendarEvent(ev);
                  setSchedulingTask(null);
                  setCalendarModalOpen(true);
                }}
                onNavigateTab={(tab) => setActiveTab(tab)}
                onSettingsPatched={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
                onNotify={notify}
              />
            )}

            {activeTab === 'tasks' && (
              <TasksView
                uid={effectiveUid}
                tasks={effectiveTasks}
                projects={effectiveProjects}
                people={effectivePeople}
                activeTimer={effectiveActiveTimer}
                onNewTask={() => {
                  setEditingTask(null);
                  setTaskModalOpen(true);
                }}
                onEditTask={(t) => {
                  setEditingTask(t);
                  setTaskModalOpen(true);
                }}
                onScheduleTask={openScheduleTask}
                onAddPerson={() => {
                  setEditingPerson(null);
                  setPersonModalOpen(true);
                }}
                onRequestConfirm={setConfirmRequest}
                onNotify={notify}
              />
            )}

            {activeTab === 'timer' && (
              <TimeLogView
                uid={effectiveUid}
                entries={effectiveTimeEntries}
                projects={effectiveProjects}
                tasks={effectiveTasks}
                people={effectivePeople}
                hasCalendarToken={Boolean(accessToken) && !isVisitor}
                onOpenManualEntry={(entry) => {
                  setEditingTimeEntry(entry);
                  setManualTimeOpen(true);
                }}
                onPushEntryToCalendar={handlePushTimeEntryToCalendar}
                onRequestConfirm={setConfirmRequest}
                onNotify={notify}
              />
            )}

            {activeTab === 'calendar' && (
              <CalendarView
                uid={effectiveUid}
                anchorDateKey={anchorDateKey}
                onChangeAnchorDate={setAnchorDateKey}
                calendars={calendars}
                selectedCalendarId={selectedCalendarId}
                onChangeCalendarId={setSelectedCalendarId}
                events={calendarEvents}
                loading={calendarLoading}
                error={calendarError}
                hasCalendarToken={Boolean(accessToken) && !isVisitor}
                tasks={effectiveTasks}
                projects={effectiveProjects}
                onReconnectCalendar={() => void handleSignIn()}
                onRefresh={() => void loadGoogleCalendarData()}
                onNewEvent={(dk) => {
                  setEditingCalendarEvent(null);
                  setSchedulingTask(null);
                  setCalendarInitialDateKey(dk || anchorDateKey);
                  setCalendarModalOpen(true);
                }}
                onEditEvent={(ev) => {
                  setEditingCalendarEvent(ev);
                  setSchedulingTask(null);
                  setCalendarModalOpen(true);
                }}
                onEditTask={(t) => {
                  if (isVisitor) {
                    notify('Visitor mode can add & explore only. Log in to edit tasks.');
                    return;
                  }
                  setEditingTask(t);
                  setTaskModalOpen(true);
                }}
                onScheduleTask={openScheduleTask}
                onNotify={notify}
              />
            )}

            {activeTab === 'projects' && (
              <ProjectsView
                uid={effectiveUid}
                projects={effectiveProjects}
                people={effectivePeople}
                tasks={effectiveTasks}
                timeEntries={effectiveTimeEntries}
                settings={effectiveSettings}
                calendars={calendars}
                employees={employees}
                isEmployee={isEmployee}
                appearance={appearance}
                onAppearanceChange={handleAppearanceChange}
                onWorkspaceNameChange={(name) => {
                  setWorkspaceName(name);
                  setSettings((prev) => ({ ...prev, workspaceName: name }));
                }}
                onNewProject={() => {
                  setEditingProject(null);
                  setProjectModalOpen(true);
                }}
                onEditProject={(p) => {
                  setEditingProject(p);
                  setProjectModalOpen(true);
                }}
                onNewPerson={() => {
                  setEditingPerson(null);
                  setPersonModalOpen(true);
                }}
                onEditPerson={(p) => {
                  setEditingPerson(p);
                  setPersonModalOpen(true);
                }}
                onRequestConfirm={setConfirmRequest}
                onNotify={notify}
              />
            )}

            {activeTab === 'code' && isOwner && (
              <Suspense
                fallback={
                  <div className="cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Loading owner source viewer...
                  </div>
                }
              >
                <CodeTabView onNotify={notify} />
              </Suspense>
            )}
          </main>
        </div>

        {/* Modals */}
        <TaskModal
          open={taskModalOpen}
          uid={effectiveUid}
          task={editingTask}
          projects={effectiveProjects}
          people={effectivePeople}
          onClose={() => setTaskModalOpen(false)}
          onAddPersonClick={() => {
            setEditingPerson(null);
            setPersonModalOpen(true);
          }}
          onNotify={notify}
        />

        <ManualTimeModal
          open={manualTimeOpen}
          uid={effectiveUid}
          entry={editingTimeEntry}
          projects={effectiveProjects}
          tasks={effectiveTasks}
          people={effectivePeople}
          onClose={() => setManualTimeOpen(false)}
          onNotify={notify}
        />

        <ProjectModal
          open={projectModalOpen}
          uid={effectiveUid}
          project={editingProject}
          onClose={() => setProjectModalOpen(false)}
          onNotify={notify}
        />

        <PersonModal
          open={personModalOpen}
          uid={effectiveUid}
          person={editingPerson}
          onClose={() => setPersonModalOpen(false)}
          onNotify={notify}
        />

        <CalendarEventModal
          open={calendarModalOpen}
          event={editingCalendarEvent}
          initialTask={schedulingTask}
          calendars={calendars}
          people={effectivePeople}
          defaultCalendarId={selectedCalendarId}
          initialDateKey={calendarInitialDateKey}
          onClose={() => setCalendarModalOpen(false)}
          onAddPersonClick={() => {
            setEditingPerson(null);
            setPersonModalOpen(true);
          }}
          onRequestSave={handleRequestCalendarSave}
          onRequestDelete={handleRequestCalendarDelete}
        />

        <ConfirmDialog
          request={confirmRequest}
          onClose={() => setConfirmRequest(null)}
        />

        <AccessModeModal
          open={accessModalOpen}
          onClose={() => setAccessModalOpen(false)}
          signedInName={signedInDisplayName}
          signedInRole={user ? (isEmployee ? 'Employee' : 'Owner') : null}
          workspaceName={displayWorkspaceTitle}
          isVisitorActive={visitorMode}
          isSigningIn={isSigningIn}
          error={authError}
          onGoogleSignIn={handleSignIn}
          onPasswordSignIn={handleEmployeePasswordSignIn}
          onEnterVisitor={handleEnterVisitorMode}
          onSignOut={handleSignOut}
          onManageWorkspace={() => setActiveTab('projects')}
        />

        {/* Non-blocking Toast */}
        {toastMessage && (
          <div
            role="status"
            className="fixed bottom-5 right-5 z-50 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg"
          >
            {toastMessage}
          </div>
        )}
      </div>
    </WorkspaceActionsProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
