import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  type ActiveTimer,
  type AppTheme,
  type EmployeeLink,
  type Person,
  type Project,
  SCHEMA_LIMITS,
  type Task,
  type TaskPriority,
  type TaskStatus,
  type TimeEntry,
  type TimerMode,
  type UserSettings,
} from '../types/workspace';
import {
  createEmployeeAuthUser,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { addDaysToDateKey, toLocalDateKey } from './timeFormat';

function sanitizeString(value: string | undefined, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function subscribeProjects(
  uid: string,
  onData: (projects: Project[]) => void
): Unsubscribe {
  const path = 'projects';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items: Project[] = snap.docs.map((d) => ({
        ...(d.data() as Omit<Project, 'id'>),
        id: d.id,
      }));
      items.sort((a, b) => a.name.localeCompare(b.name));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribePeople(
  uid: string,
  onData: (people: Person[]) => void
): Unsubscribe {
  const path = 'people';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items: Person[] = snap.docs.map((d) => ({
        ...(d.data() as Omit<Person, 'id'>),
        id: d.id,
      }));
      items.sort((a, b) => a.name.localeCompare(b.name));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeTasks(
  uid: string,
  onData: (tasks: Task[]) => void
): Unsubscribe {
  const path = 'tasks';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: Task[] = snap.docs.map((d) => ({
        ...(d.data() as Omit<Task, 'id'>),
        id: d.id,
      }));
      items.sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() ?? 0;
        const bTime = b.createdAt?.toMillis?.() ?? 0;
        return bTime - aTime;
      });
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeTimeEntries(
  uid: string,
  onData: (entries: TimeEntry[]) => void
): Unsubscribe {
  const path = 'timeEntries';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: TimeEntry[] = snap.docs.map((d) => ({
        ...(d.data() as Omit<TimeEntry, 'id'>),
        id: d.id,
      }));
      items.sort((a, b) => b.startTime.localeCompare(a.startTime));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeActiveTimer(
  uid: string,
  onData: (timer: ActiveTimer | null) => void
): Unsubscribe {
  const path = `activeTimers/${uid}`;
  return onSnapshot(
    doc(db, 'activeTimers', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
      } else {
        onData(snap.data() as ActiveTimer);
      }
    },
    (err) => handleFirestoreError(err, OperationType.GET, path)
  );
}

export const DEFAULT_SETTINGS = (uid: string): Omit<UserSettings, 'updatedAt'> => ({
  ownerId: uid,
  dailyGoalHours: 6,
  workdayStartHour: 9,
  workdayEndHour: 18,
  pomodoroMinutes: 25,
  shortBreakMinutes: 5,
  defaultCalendarId: 'primary',
  theme: 'dark',
  backgroundColor: '#050914',
  workspaceName: 'Cadence',
  fontPreset: 'jakarta',
  textColor: 'default',
  backdropTextColor: '#38BDF8',
  neonEnabled: false,
  wallpaperEnabled: true,
  rainEnabled: true,
  wallpaperOpacity: 88,
  surfaceOpacity: 78,
});

export async function loadOrCreateSettings(uid: string): Promise<UserSettings> {
  const path = `users/${uid}/private/settings`;
  const ref = doc(db, 'users', uid, 'private', 'settings');
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as UserSettings;
      return {
        ...DEFAULT_SETTINGS(uid),
        ...data,
      };
    }
    const defaults = DEFAULT_SETTINGS(uid);
    await setDoc(ref, {
      ...defaults,
      updatedAt: serverTimestamp(),
    });
    return defaults;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveUserSettings(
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
): Promise<void> {
  const path = `users/${uid}/private/settings`;
  const ref = doc(db, 'users', uid, 'private', 'settings');
  try {
    const snap = await getDoc(ref);
    const defaults = DEFAULT_SETTINGS(uid);
    const current = snap.exists() ? { ...defaults, ...(snap.data() as UserSettings) } : defaults;

    const rawBg = updates.backgroundColor ?? current.backgroundColor ?? 'default';
    const validBg =
      rawBg === 'default' || SCHEMA_LIMITS.COLOR_PATTERN.test(rawBg) ? rawBg : 'default';

    const rawText = updates.textColor ?? current.textColor ?? 'default';
    const validText =
      rawText === 'default' || SCHEMA_LIMITS.COLOR_PATTERN.test(rawText) ? rawText : 'default';

    const rawBackdropText = updates.backdropTextColor ?? current.backdropTextColor ?? '#38BDF8';
    const validBackdropText =
      rawBackdropText === 'default' || SCHEMA_LIMITS.COLOR_PATTERN.test(rawBackdropText)
        ? rawBackdropText
        : '#38BDF8';

    const cleanName =
      sanitizeString(updates.workspaceName ?? current.workspaceName, SCHEMA_LIMITS.WORKSPACE_NAME_MAX) ||
      'Cadence';

    const allowedFonts = new Set([
      'jakarta',
      'outfit',
      'bricolage',
      'serif',
      'orbitron',
      'mono',
      'manrope',
      'jp',
    ]);
    const fontPreset = updates.fontPreset ?? current.fontPreset ?? 'jakarta';

    const next = {
      ownerId: uid,
      dailyGoalHours: Math.min(24, Math.max(1, updates.dailyGoalHours ?? current.dailyGoalHours)),
      workdayStartHour: Math.min(23, Math.max(0, updates.workdayStartHour ?? current.workdayStartHour)),
      workdayEndHour: Math.min(24, Math.max(1, updates.workdayEndHour ?? current.workdayEndHour)),
      pomodoroMinutes: Math.min(
        SCHEMA_LIMITS.POMODORO_MAX,
        Math.max(SCHEMA_LIMITS.POMODORO_MIN, updates.pomodoroMinutes ?? current.pomodoroMinutes)
      ),
      shortBreakMinutes: Math.min(60, Math.max(1, updates.shortBreakMinutes ?? current.shortBreakMinutes)),
      defaultCalendarId:
        sanitizeString(updates.defaultCalendarId ?? current.defaultCalendarId, SCHEMA_LIMITS.CALENDAR_ID_MAX) ||
        'primary',
      theme: (updates.theme ?? current.theme) as AppTheme,
      backgroundColor: validBg,
      workspaceName: cleanName,
      fontPreset: (allowedFonts.has(fontPreset) ? fontPreset : 'jakarta') as UserSettings['fontPreset'],
      textColor: validText,
      backdropTextColor: validBackdropText,
      neonEnabled: Boolean(updates.neonEnabled ?? current.neonEnabled ?? false),
      wallpaperEnabled: Boolean(updates.wallpaperEnabled ?? current.wallpaperEnabled ?? true),
      rainEnabled: Boolean(updates.rainEnabled ?? current.rainEnabled ?? true),
      wallpaperOpacity: Math.min(
        100,
        Math.max(0, Math.round(Number(updates.wallpaperOpacity ?? current.wallpaperOpacity ?? 85)))
      ),
      surfaceOpacity: Math.min(
        100,
        Math.max(20, Math.round(Number(updates.surfaceOpacity ?? current.surfaceOpacity ?? 76)))
      ),
      updatedAt: serverTimestamp(),
    };
    if (next.workdayEndHour <= next.workdayStartHour) {
      next.workdayEndHour = Math.min(24, next.workdayStartHour + 1);
    }
    if (snap.exists()) {
      await updateDoc(ref, next);
    } else {
      await setDoc(ref, next);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- People ---
export async function createPerson(
  uid: string,
  input: {
    name: string;
    email?: string;
    role?: string;
    color: string;
  }
): Promise<string> {
  const id = generateId('person');
  const path = `people/${id}`;
  const cleanName = sanitizeString(input.name, SCHEMA_LIMITS.PERSON_NAME_MAX);
  if (!cleanName) throw new Error('Person name is required.');
  const cleanColor = SCHEMA_LIMITS.COLOR_PATTERN.test(input.color) ? input.color : '#2563EB';

  try {
    await setDoc(doc(db, 'people', id), {
      ownerId: uid,
      name: cleanName,
      email: sanitizeString(input.email, SCHEMA_LIMITS.PERSON_EMAIL_MAX),
      role: sanitizeString(input.role, SCHEMA_LIMITS.PERSON_ROLE_MAX),
      color: cleanColor,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updatePerson(
  personId: string,
  input: {
    name: string;
    email?: string;
    role?: string;
    color: string;
  }
): Promise<void> {
  const path = `people/${personId}`;
  const cleanName = sanitizeString(input.name, SCHEMA_LIMITS.PERSON_NAME_MAX);
  if (!cleanName) throw new Error('Person name is required.');
  const cleanColor = SCHEMA_LIMITS.COLOR_PATTERN.test(input.color) ? input.color : '#2563EB';

  try {
    await updateDoc(doc(db, 'people', personId), {
      name: cleanName,
      email: sanitizeString(input.email, SCHEMA_LIMITS.PERSON_EMAIL_MAX),
      role: sanitizeString(input.role, SCHEMA_LIMITS.PERSON_ROLE_MAX),
      color: cleanColor,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deletePerson(personId: string): Promise<void> {
  const path = `people/${personId}`;
  try {
    await deleteDoc(doc(db, 'people', personId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Projects ---
export async function createProject(
  uid: string,
  input: {
    name: string;
    color: string;
    client?: string;
    billable: boolean;
    hourlyRate?: number;
  }
): Promise<string> {
  const id = generateId('proj');
  const path = `projects/${id}`;
  const cleanName = sanitizeString(input.name, SCHEMA_LIMITS.PROJECT_NAME_MAX);
  if (!cleanName) throw new Error('Project name is required.');
  const cleanColor = SCHEMA_LIMITS.COLOR_PATTERN.test(input.color) ? input.color : '#2563EB';
  const rate = Math.min(SCHEMA_LIMITS.HOURLY_RATE_MAX, Math.max(0, Number(input.hourlyRate || 0)));

  try {
    await setDoc(doc(db, 'projects', id), {
      ownerId: uid,
      name: cleanName,
      color: cleanColor,
      client: sanitizeString(input.client, SCHEMA_LIMITS.CLIENT_NAME_MAX),
      billable: Boolean(input.billable),
      hourlyRate: rate,
      archived: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateProject(
  projectId: string,
  input: {
    name: string;
    color: string;
    client?: string;
    billable: boolean;
    hourlyRate?: number;
  }
): Promise<void> {
  const path = `projects/${projectId}`;
  const cleanName = sanitizeString(input.name, SCHEMA_LIMITS.PROJECT_NAME_MAX);
  if (!cleanName) throw new Error('Project name is required.');
  const cleanColor = SCHEMA_LIMITS.COLOR_PATTERN.test(input.color) ? input.color : '#2563EB';
  const rate = Math.min(SCHEMA_LIMITS.HOURLY_RATE_MAX, Math.max(0, Number(input.hourlyRate || 0)));

  try {
    await updateDoc(doc(db, 'projects', projectId), {
      name: cleanName,
      color: cleanColor,
      client: sanitizeString(input.client, SCHEMA_LIMITS.CLIENT_NAME_MAX),
      billable: Boolean(input.billable),
      hourlyRate: rate,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function toggleArchiveProject(projectId: string, archived: boolean): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      archived,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteProject(projectId: string): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Tasks ---
export async function createTask(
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
): Promise<string> {
  const id = generateId('task');
  const path = `tasks/${id}`;
  const cleanTitle = sanitizeString(input.title, SCHEMA_LIMITS.TASK_TITLE_MAX);
  if (!cleanTitle) throw new Error('Task title is required.');

  try {
    await setDoc(doc(db, 'tasks', id), {
      ownerId: uid,
      title: cleanTitle,
      notes: sanitizeString(input.notes, SCHEMA_LIMITS.TASK_NOTES_MAX),
      status: input.status || 'todo',
      priority: input.priority || 'medium',
      projectId: sanitizeString(input.projectId, SCHEMA_LIMITS.ID_MAX),
      assigneeId: sanitizeString(input.assigneeId, SCHEMA_LIMITS.ID_MAX),
      dueDate: sanitizeString(input.dueDate, SCHEMA_LIMITS.DATE_MAX),
      estimatedMinutes: Math.min(
        SCHEMA_LIMITS.ESTIMATE_MINUTES_MAX,
        Math.max(0, Number(input.estimatedMinutes || 0))
      ),
      totalTrackedSeconds: 0,
      calendarEventId: '',
      calendarId: '',
      scheduledStart: '',
      scheduledEnd: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateTask(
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
): Promise<void> {
  const path = `tasks/${taskId}`;
  const cleanTitle = sanitizeString(input.title, SCHEMA_LIMITS.TASK_TITLE_MAX);
  if (!cleanTitle) throw new Error('Task title is required.');

  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      title: cleanTitle,
      notes: sanitizeString(input.notes, SCHEMA_LIMITS.TASK_NOTES_MAX),
      status: input.status,
      priority: input.priority,
      projectId: sanitizeString(input.projectId, SCHEMA_LIMITS.ID_MAX),
      assigneeId: sanitizeString(input.assigneeId, SCHEMA_LIMITS.ID_MAX),
      dueDate: sanitizeString(input.dueDate, SCHEMA_LIMITS.DATE_MAX),
      estimatedMinutes: Math.min(
        SCHEMA_LIMITS.ESTIMATE_MINUTES_MAX,
        Math.max(0, Number(input.estimatedMinutes || 0))
      ),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function setTaskStatus(taskId: string, status: TaskStatus): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function setTaskPriority(taskId: string, priority: TaskPriority): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      priority,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function setTaskAssignee(taskId: string, assigneeId: string): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      assigneeId: sanitizeString(assigneeId, SCHEMA_LIMITS.ID_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateTaskInline(
  taskId: string,
  updates: Partial<{
    title: string;
    projectId: string;
    dueDate: string;
    estimatedMinutes: number;
  }>
): Promise<void> {
  const path = `tasks/${taskId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.title !== undefined) {
    const clean = sanitizeString(updates.title, SCHEMA_LIMITS.TASK_TITLE_MAX);
    if (!clean) throw new Error('Task title cannot be empty.');
    payload.title = clean;
  }
  if (updates.projectId !== undefined) {
    payload.projectId = sanitizeString(updates.projectId, SCHEMA_LIMITS.ID_MAX);
  }
  if (updates.dueDate !== undefined) {
    payload.dueDate = sanitizeString(updates.dueDate, SCHEMA_LIMITS.DATE_MAX);
  }
  if (updates.estimatedMinutes !== undefined) {
    payload.estimatedMinutes = Math.min(
      SCHEMA_LIMITS.ESTIMATE_MINUTES_MAX,
      Math.max(0, Number(updates.estimatedMinutes || 0))
    );
  }
  try {
    await updateDoc(doc(db, 'tasks', taskId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateTaskCalendarLink(
  taskId: string,
  payload: {
    calendarEventId: string;
    calendarId: string;
    scheduledStart: string;
    scheduledEnd: string;
    dueDate?: string;
  }
): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      calendarEventId: sanitizeString(payload.calendarEventId, SCHEMA_LIMITS.CALENDAR_ID_MAX),
      calendarId: sanitizeString(payload.calendarId, SCHEMA_LIMITS.CALENDAR_ID_MAX),
      scheduledStart: sanitizeString(payload.scheduledStart, SCHEMA_LIMITS.ISO_MAX),
      scheduledEnd: sanitizeString(payload.scheduledEnd, SCHEMA_LIMITS.ISO_MAX),
      ...(payload.dueDate !== undefined
        ? { dueDate: sanitizeString(payload.dueDate, SCHEMA_LIMITS.DATE_MAX) }
        : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTask(taskId: string): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'tasks', taskId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Active Timer & Time Entries ---
export async function startActiveTimer(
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
): Promise<void> {
  const path = `activeTimers/${uid}`;
  const cleanDesc = sanitizeString(input.description, SCHEMA_LIMITS.ENTRY_DESC_MAX) || 'Focused work';
  const now = new Date();

  try {
    await setDoc(doc(db, 'activeTimers', uid), {
      ownerId: uid,
      description: cleanDesc,
      projectId: sanitizeString(input.projectId, SCHEMA_LIMITS.ID_MAX),
      taskId: sanitizeString(input.taskId, SCHEMA_LIMITS.ID_MAX),
      assigneeId: sanitizeString(input.assigneeId, SCHEMA_LIMITS.ID_MAX),
      startedAt: now.toISOString(),
      startedAtMs: now.getTime(),
      billable: Boolean(input.billable),
      mode: input.mode,
      targetMinutes: Math.min(240, Math.max(0, Number(input.targetMinutes || 0))),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateActiveTimerMeta(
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
): Promise<void> {
  const path = `activeTimers/${uid}`;
  const cleanDesc = sanitizeString(input.description, SCHEMA_LIMITS.ENTRY_DESC_MAX) || 'Focused work';

  try {
    await updateDoc(doc(db, 'activeTimers', uid), {
      description: cleanDesc,
      projectId: sanitizeString(input.projectId, SCHEMA_LIMITS.ID_MAX),
      taskId: sanitizeString(input.taskId, SCHEMA_LIMITS.ID_MAX),
      assigneeId: sanitizeString(input.assigneeId, SCHEMA_LIMITS.ID_MAX),
      billable: Boolean(input.billable),
      mode: input.mode,
      targetMinutes: Math.min(240, Math.max(0, Number(input.targetMinutes || 0))),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function stopAndSaveTimer(
  uid: string,
  timer: ActiveTimer,
  overrideDescription?: string
): Promise<string> {
  const entryId = generateId('entry');
  const now = new Date();
  const durationSeconds = Math.min(
    SCHEMA_LIMITS.DURATION_SECONDS_MAX,
    Math.max(1, Math.round((now.getTime() - timer.startedAtMs) / 1000))
  );
  const cleanDesc =
    sanitizeString(overrideDescription ?? timer.description, SCHEMA_LIMITS.ENTRY_DESC_MAX) ||
    'Focused work';

  try {
    // Check referenced docs still exist before committing batch so deleted refs never break saving
    let validTaskId = '';
    if (timer.taskId) {
      const taskSnap = await getDoc(doc(db, 'tasks', timer.taskId));
      if (taskSnap.exists()) validTaskId = timer.taskId;
    }
    let validProjectId = '';
    if (timer.projectId) {
      const projSnap = await getDoc(doc(db, 'projects', timer.projectId));
      if (projSnap.exists()) validProjectId = timer.projectId;
    }
    let validAssigneeId = '';
    if (timer.assigneeId) {
      const personSnap = await getDoc(doc(db, 'people', timer.assigneeId));
      if (personSnap.exists()) validAssigneeId = timer.assigneeId;
    }

    const batch = writeBatch(db);
    const entryRef = doc(db, 'timeEntries', entryId);
    batch.set(entryRef, {
      ownerId: uid,
      description: cleanDesc,
      projectId: validProjectId,
      taskId: validTaskId,
      assigneeId: validAssigneeId,
      startTime: timer.startedAt,
      endTime: now.toISOString(),
      durationSeconds,
      billable: Boolean(timer.billable),
      calendarEventId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.delete(doc(db, 'activeTimers', uid));

    if (validTaskId) {
      batch.update(doc(db, 'tasks', validTaskId), {
        totalTrackedSeconds: increment(durationSeconds),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return entryId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `timeEntries/${entryId}`);
  }
}

export async function discardActiveTimer(uid: string): Promise<void> {
  const path = `activeTimers/${uid}`;
  try {
    await deleteDoc(doc(db, 'activeTimers', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createManualTimeEntry(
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
): Promise<string> {
  const entryId = generateId('entry');
  const startMs = new Date(input.startTime).getTime();
  const endMs = new Date(input.endTime).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    throw new Error('End time must be after start time.');
  }
  const durationSeconds = Math.min(
    SCHEMA_LIMITS.DURATION_SECONDS_MAX,
    Math.max(1, Math.round((endMs - startMs) / 1000))
  );
  const cleanDesc = sanitizeString(input.description, SCHEMA_LIMITS.ENTRY_DESC_MAX);
  if (!cleanDesc) throw new Error('Description is required.');

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'timeEntries', entryId), {
      ownerId: uid,
      description: cleanDesc,
      projectId: sanitizeString(input.projectId, SCHEMA_LIMITS.ID_MAX),
      taskId: sanitizeString(input.taskId, SCHEMA_LIMITS.ID_MAX),
      assigneeId: sanitizeString(input.assigneeId, SCHEMA_LIMITS.ID_MAX),
      startTime: new Date(startMs).toISOString(),
      endTime: new Date(endMs).toISOString(),
      durationSeconds,
      billable: Boolean(input.billable),
      calendarEventId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (input.taskId) {
      batch.update(doc(db, 'tasks', input.taskId), {
        totalTrackedSeconds: increment(durationSeconds),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return entryId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `timeEntries/${entryId}`);
  }
}

export async function updateTimeEntry(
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
): Promise<void> {
  const path = `timeEntries/${entryId}`;
  const startMs = new Date(input.startTime).getTime();
  const endMs = new Date(input.endTime).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    throw new Error('End time must be after start time.');
  }
  const durationSeconds = Math.min(
    SCHEMA_LIMITS.DURATION_SECONDS_MAX,
    Math.max(1, Math.round((endMs - startMs) / 1000))
  );
  const cleanDesc = sanitizeString(input.description, SCHEMA_LIMITS.ENTRY_DESC_MAX);
  if (!cleanDesc) throw new Error('Description is required.');

  try {
    await updateDoc(doc(db, 'timeEntries', entryId), {
      description: cleanDesc,
      projectId: sanitizeString(input.projectId, SCHEMA_LIMITS.ID_MAX),
      taskId: sanitizeString(input.taskId, SCHEMA_LIMITS.ID_MAX),
      assigneeId: sanitizeString(input.assigneeId, SCHEMA_LIMITS.ID_MAX),
      startTime: new Date(startMs).toISOString(),
      endTime: new Date(endMs).toISOString(),
      durationSeconds,
      billable: Boolean(input.billable),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateTimeEntryInline(
  entryId: string,
  updates: Partial<{
    description: string;
    projectId: string;
    assigneeId: string;
    billable: boolean;
  }>
): Promise<void> {
  const path = `timeEntries/${entryId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.description !== undefined) {
    const clean = sanitizeString(updates.description, SCHEMA_LIMITS.ENTRY_DESC_MAX);
    if (!clean) throw new Error('Description cannot be empty.');
    payload.description = clean;
  }
  if (updates.projectId !== undefined) {
    payload.projectId = sanitizeString(updates.projectId, SCHEMA_LIMITS.ID_MAX);
  }
  if (updates.assigneeId !== undefined) {
    payload.assigneeId = sanitizeString(updates.assigneeId, SCHEMA_LIMITS.ID_MAX);
  }
  if (updates.billable !== undefined) {
    payload.billable = Boolean(updates.billable);
  }
  try {
    await updateDoc(doc(db, 'timeEntries', entryId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function linkTimeEntryCalendar(
  entryId: string,
  calendarEventId: string
): Promise<void> {
  const path = `timeEntries/${entryId}`;
  try {
    await updateDoc(doc(db, 'timeEntries', entryId), {
      calendarEventId: sanitizeString(calendarEventId, SCHEMA_LIMITS.CALENDAR_ID_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTimeEntry(entryId: string): Promise<void> {
  const path = `timeEntries/${entryId}`;
  try {
    await deleteDoc(doc(db, 'timeEntries', entryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Explicit user-triggered starter workspace (<= 10 docs)
export async function seedStarterWorkspace(uid: string): Promise<void> {
  const today = toLocalDateKey(new Date());
  const tomorrow = addDaysToDateKey(today, 1);

  const proj1 = generateId('proj');
  const proj2 = generateId('proj');
  const person1 = generateId('person');
  const task1 = generateId('task');
  const task2 = generateId('task');
  const task3 = generateId('task');
  const entry1 = generateId('entry');

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'projects', proj1), {
      ownerId: uid,
      name: 'Product Launch',
      color: '#2563EB',
      client: 'Internal',
      billable: false,
      hourlyRate: 0,
      archived: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'projects', proj2), {
      ownerId: uid,
      name: 'Client Advisory',
      color: '#0D9488',
      client: 'Northwind Co.',
      billable: true,
      hourlyRate: 120,
      archived: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'people', person1), {
      ownerId: uid,
      name: 'Alex Rivera',
      email: 'alex.rivera@example.com',
      role: 'Product Lead',
      color: '#2563EB',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'tasks', task1), {
      ownerId: uid,
      title: 'Finalize Q4 sprint roadmap and deliverables',
      notes: 'Review priority milestones with engineering before afternoon sync.',
      status: 'in_progress',
      priority: 'high',
      projectId: proj1,
      assigneeId: person1,
      dueDate: today,
      estimatedMinutes: 90,
      totalTrackedSeconds: 2700,
      calendarEventId: '',
      calendarId: '',
      scheduledStart: '',
      scheduledEnd: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'tasks', task2), {
      ownerId: uid,
      title: 'Prepare Northwind architecture review deck',
      notes: 'Include capacity benchmarks and cost projection slides.',
      status: 'todo',
      priority: 'urgent',
      projectId: proj2,
      assigneeId: '',
      dueDate: today,
      estimatedMinutes: 60,
      totalTrackedSeconds: 0,
      calendarEventId: '',
      calendarId: '',
      scheduledStart: '',
      scheduledEnd: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'tasks', task3), {
      ownerId: uid,
      title: 'Audit weekly analytics and customer feedback',
      notes: 'Export CSV breakdown for Friday standup.',
      status: 'todo',
      priority: 'medium',
      projectId: proj1,
      assigneeId: person1,
      dueDate: tomorrow,
      estimatedMinutes: 45,
      totalTrackedSeconds: 0,
      calendarEventId: '',
      calendarId: '',
      scheduledStart: '',
      scheduledEnd: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const now = new Date();
    const start = new Date(now.getTime() - 45 * 60 * 1000);
    batch.set(doc(db, 'timeEntries', entry1), {
      ownerId: uid,
      description: 'Drafted initial sprint roadmap milestones',
      projectId: proj1,
      taskId: task1,
      assigneeId: person1,
      startTime: start.toISOString(),
      endTime: now.toISOString(),
      durationSeconds: 2700,
      billable: false,
      calendarEventId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'projects');
  }
}

// --- Owner-Created Employee Accounts ---
export async function getEmployeeLink(uid: string): Promise<EmployeeLink | null> {
  const path = `employeeLinks/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'employeeLinks', uid));
    if (!snap.exists()) return null;
    return {
      ...(snap.data() as Omit<EmployeeLink, 'id'>),
      id: snap.id,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export function subscribeEmployees(
  ownerUid: string,
  onData: (employees: EmployeeLink[]) => void
): Unsubscribe {
  const path = 'employeeLinks';
  const q = query(
    collection(db, path),
    where('workspaceOwnerId', '==', ownerUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: EmployeeLink[] = snap.docs.map((d) => ({
        ...(d.data() as Omit<EmployeeLink, 'id'>),
        id: d.id,
      }));
      items.sort((a, b) => a.displayName.localeCompare(b.displayName));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function createEmployeeLogin(
  ownerUid: string,
  input: {
    displayName: string;
    username: string;
    password: string;
    role?: string;
    contactEmail?: string;
    loginWithEmailOnly?: boolean;
  }
): Promise<EmployeeLink> {
  const cleanName = sanitizeString(input.displayName, SCHEMA_LIMITS.PERSON_NAME_MAX);
  if (!cleanName) throw new Error('Employee full name is required.');

  const cleanUsername = input.username.trim().toLowerCase();
  if (
    cleanUsername.length < SCHEMA_LIMITS.USERNAME_MIN ||
    cleanUsername.length > SCHEMA_LIMITS.USERNAME_MAX ||
    !SCHEMA_LIMITS.USERNAME_PATTERN.test(cleanUsername)
  ) {
    throw new Error('Username must be 2-40 characters (lowercase letters, numbers, _ or -).');
  }

  const cleanRole = sanitizeString(input.role, SCHEMA_LIMITS.PERSON_ROLE_MAX) || 'Employee';
  const cleanContactEmail = sanitizeString(input.contactEmail, SCHEMA_LIMITS.PERSON_EMAIL_MAX);

  // Check if username alias is already claimed before creating Auth user
  if (!input.loginWithEmailOnly) {
    const existingAlias = await getDoc(doc(db, 'staffAliases', cleanUsername));
    if (existingAlias.exists()) {
      throw new Error(`Username "${cleanUsername}" is already taken. Choose another username.`);
    }
  }

  const created = await createEmployeeAuthUser({
    ownerUid,
    displayName: cleanName,
    username: cleanUsername,
    password: input.password,
    loginWithEmailOnly: input.loginWithEmailOnly,
    contactEmail: cleanContactEmail,
  });

  const linkData = {
    employeeUid: created.employeeUid,
    workspaceOwnerId: ownerUid,
    displayName: cleanName,
    username: cleanUsername,
    authAlias: created.authAlias,
    contactEmail: cleanContactEmail,
    role: cleanRole,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'employeeLinks', created.employeeUid), linkData);
    if (created.usesAliasLookup) {
      batch.set(doc(db, 'staffAliases', cleanUsername), {
        ownerId: ownerUid,
        authAlias: created.authAlias,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return {
      id: created.employeeUid,
      employeeUid: created.employeeUid,
      workspaceOwnerId: ownerUid,
      displayName: cleanName,
      username: cleanUsername,
      authAlias: created.authAlias,
      contactEmail: cleanContactEmail,
      role: cleanRole,
      active: true,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `employeeLinks/${created.employeeUid}`);
  }
}

export async function setEmployeeActive(employee: EmployeeLink, active: boolean): Promise<void> {
  const path = `employeeLinks/${employee.employeeUid}`;
  try {
    await updateDoc(doc(db, 'employeeLinks', employee.employeeUid), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteEmployeeLogin(employee: EmployeeLink): Promise<void> {
  const path = `employeeLinks/${employee.employeeUid}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'employeeLinks', employee.employeeUid));
    if (employee.authAlias.endsWith('@staff.cadence.internal') && employee.username) {
      batch.delete(doc(db, 'staffAliases', employee.username));
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
