import { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  Check,
  Edit2,
  ExternalLink,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { useWorkspaceActions } from '../lib/workspaceContext';
import {
  formatDurationShort,
  formatFriendlyDate,
  formatHoursDecimal,
  formatTimeOfDay,
  toLocalDateKey,
} from '../lib/timeFormat';
import {
  type ActiveTimer,
  type CalendarEventItem,
  type Person,
  type Project,
  SCHEMA_LIMITS,
  type Task,
  type TaskPriority,
  type TimeEntry,
  type UserSettings,
} from '../types/workspace';
import { GoogleSignInButton } from './GoogleSignInButton';

interface TodayViewProps {
  uid: string;
  tasks: Task[];
  projects: Project[];
  people: Person[];
  timeEntries: TimeEntry[];
  activeTimer: ActiveTimer | null;
  settings: UserSettings;
  calendarEvents: CalendarEventItem[];
  calendarLoading: boolean;
  calendarError: string | null;
  hasCalendarToken: boolean;
  onReconnectCalendar: () => void;
  onRefreshCalendar: () => void;
  onNewTaskModal: () => void;
  onEditTask: (task: Task) => void;
  onScheduleTask: (task: Task) => void;
  onAddPerson: () => void;
  onNewCalendarEvent: () => void;
  onEditCalendarEvent: (ev: CalendarEventItem) => void;
  onNavigateTab: (tab: 'tasks' | 'timer' | 'calendar' | 'projects') => void;
  onNotify: (msg: string) => void;
  onSettingsPatched?: (patch: Partial<UserSettings>) => void;
}

export function TodayView({
  uid,
  tasks,
  projects,
  people,
  timeEntries,
  activeTimer,
  settings,
  calendarEvents,
  calendarLoading,
  calendarError,
  hasCalendarToken,
  onReconnectCalendar,
  onRefreshCalendar,
  onEditTask,
  onScheduleTask,
  onAddPerson,
  onNewCalendarEvent,
  onEditCalendarEvent,
  onNavigateTab,
  onNotify,
  onSettingsPatched,
}: TodayViewProps) {
  const {
    isVisitor,
    createTask,
    saveUserSettings,
    seedStarterWorkspace,
    setTaskPriority,
    setTaskStatus,
    startActiveTimer,
    updateTaskInline,
  } = useWorkspaceActions();
  const [quickTitle, setQuickTitle] = useState('');
  const [addingQuick, setAddingQuick] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Inline editable daily goal
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(settings.dailyGoalHours));

  // Inline editable task title
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskTitleDraft, setTaskTitleDraft] = useState('');

  const todayKey = toLocalDateKey(new Date());

  const projectMap = useMemo(() => {
    const map: Record<string, Project> = {};
    for (const p of projects) map[p.id] = p;
    return map;
  }, [projects]);

  const personMap = useMemo(() => {
    const map: Record<string, Person> = {};
    for (const p of people) map[p.id] = p;
    return map;
  }, [people]);

  const todayStats = useMemo(() => {
    let trackedSec = 0;
    let billableSec = 0;
    let billableAmount = 0;

    for (const entry of timeEntries) {
      const entryDate = toLocalDateKey(new Date(entry.startTime));
      if (entryDate === todayKey) {
        trackedSec += entry.durationSeconds;
        if (entry.billable) {
          billableSec += entry.durationSeconds;
          const proj = entry.projectId ? projectMap[entry.projectId] : undefined;
          if (proj?.hourlyRate) {
            billableAmount += (entry.durationSeconds / 3600) * proj.hourlyRate;
          }
        }
      }
    }

    const focusTasks = tasks.filter(
      (t) => t.dueDate === todayKey || t.status === 'in_progress' || t.priority === 'urgent'
    );
    const doneToday = focusTasks.filter((t) => t.status === 'done').length;

    return {
      trackedSec,
      billableSec,
      billableAmount,
      focusTotal: focusTasks.length,
      doneToday,
    };
  }, [timeEntries, tasks, todayKey, projectMap]);

  const priorityQueue = useMemo(() => {
    const rank: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
    return [...tasks]
      .filter((t) => t.status !== 'done')
      .sort((a, b) => {
        const aDueToday = a.dueDate === todayKey ? 0 : 1;
        const bDueToday = b.dueDate === todayKey ? 0 : 1;
        if (aDueToday !== bDueToday) return aDueToday - bDueToday;
        return (rank[a.priority] ?? 2) - (rank[b.priority] ?? 2);
      })
      .slice(0, 8);
  }, [tasks, todayKey]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    setAddingQuick(true);
    try {
      await createTask(uid, {
        title: quickTitle.trim(),
        dueDate: todayKey,
        priority: 'medium',
        status: 'todo',
      });
      setQuickTitle('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to add task.');
    } finally {
      setAddingQuick(false);
    }
  };

  const commitGoalEdit = async () => {
    setEditingGoal(false);
    const parsed = Math.min(24, Math.max(1, Number(goalDraft) || settings.dailyGoalHours));
    if (parsed !== settings.dailyGoalHours) {
      onSettingsPatched?.({ dailyGoalHours: parsed });
      await saveUserSettings(uid, { dailyGoalHours: parsed });
      onNotify(`Daily focus goal updated to ${parsed}h.`);
    }
  };

  const commitInlineTaskTitle = async (task: Task) => {
    const trimmed = taskTitleDraft.trim();
    setEditingTaskId(null);
    if (trimmed && trimmed !== task.title) {
      try {
        await updateTaskInline(task.id, { title: trimmed });
        onNotify('Task updated.');
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Unable to update task.');
      }
    }
  };

  const handleStartTaskTimer = async (task: Task) => {
    try {
      const proj = task.projectId ? projectMap[task.projectId] : undefined;
      await startActiveTimer(uid, {
        description: task.title.slice(0, SCHEMA_LIMITS.ENTRY_DESC_MAX),
        projectId: task.projectId || '',
        taskId: task.id,
        assigneeId: task.assigneeId || '',
        billable: proj?.billable ?? false,
        mode: 'stopwatch',
        targetMinutes: 0,
      });
      if (task.status === 'todo') {
        await setTaskStatus(task.id, 'in_progress');
      }
      onNotify(`Timer started for "${task.title}"`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to start timer.');
    }
  };

  const handleStartEventTimer = async (ev: CalendarEventItem) => {
    try {
      await startActiveTimer(uid, {
        description: ev.summary.slice(0, SCHEMA_LIMITS.ENTRY_DESC_MAX),
        projectId: '',
        taskId: '',
        billable: false,
        mode: 'stopwatch',
        targetMinutes: 0,
      });
      onNotify(`Timer started for "${ev.summary}"`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to start timer.');
    }
  };

  const handleSeedSample = async () => {
    setSeeding(true);
    try {
      await seedStarterWorkspace(uid);
      onNotify('Starter projects, person, tasks, and time entry added.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to create sample data.');
    } finally {
      setSeeding(false);
    }
  };

  const goalPercent = Math.min(
    100,
    Math.round((todayStats.trackedSec / (settings.dailyGoalHours * 3600)) * 100)
  );

  return (
    <div className="space-y-6">
      {/* 4-column flat KPI strip */}
      <div className="cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/70 dark:divide-slate-700/70">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Tracked Today</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 cadence-neon-text">
              {formatDurationShort(todayStats.trackedSec)}
            </span>
            {editingGoal ? (
              <input
                type="number"
                min={1}
                max={24}
                autoFocus
                aria-label="Daily goal hours"
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                onBlur={() => void commitGoalEdit()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void commitGoalEdit();
                  if (e.key === 'Escape') setEditingGoal(false);
                }}
                className="w-16 px-2 py-0.5 text-xs font-mono tabular-nums cadence-surface-subtle border border-blue-500 rounded text-slate-900 dark:text-slate-100"
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (isVisitor) {
                    onNotify('Visitor mode can add & explore only. Log in to edit daily goals.');
                    return;
                  }
                  setGoalDraft(String(settings.dailyGoalHours));
                  setEditingGoal(true);
                }}
                title={isVisitor ? 'Log in to edit daily focus goal' : 'Click to edit daily focus goal'}
                className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-cyan-400 underline decoration-dotted underline-offset-2"
              >
                / {settings.dailyGoalHours}.0h goal
              </button>
            )}
          </div>
          <div className="mt-3 h-1.5 w-full bg-slate-200/70 dark:bg-slate-800/80 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all duration-300"
              style={{ width: `${goalPercent}%` }}
            />
          </div>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Daily Focus Queue</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 cadence-neon-text">
              {todayStats.doneToday} / {todayStats.focusTotal}
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('tasks')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 cadence-neon-text hover:underline whitespace-nowrap"
            >
              All tasks
            </button>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
            Completed today or in active sprint
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">People &amp; Billing</p>
            <button
              type="button"
              onClick={onAddPerson}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 cadence-neon-text hover:underline whitespace-nowrap"
            >
              <UserPlus className="w-3 h-3" />
              Add person
            </button>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 cadence-neon-text">
              ${todayStats.billableAmount.toFixed(0)}
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {people.length} {people.length === 1 ? 'person' : 'people'} · {formatHoursDecimal(todayStats.billableSec)}h
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
            Active collaborators and billable total
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Google Calendar</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 cadence-neon-text">
              {hasCalendarToken ? calendarEvents.length : '—'}
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('calendar')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 cadence-neon-text hover:underline whitespace-nowrap"
            >
              Open calendar
            </button>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
            {hasCalendarToken ? 'Scheduled events today (PHT)' : 'Reconnect to sync events'}
          </p>
        </div>
      </div>

      {/* Main 2-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Priority Tasks */}
        <div className="lg:col-span-7 cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100 cadence-neon-text">
                Priority Task Queue
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Click any title to rename inline, or open full details
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('tasks')}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
            >
              Manage all
            </button>
          </div>

          <form
            onSubmit={handleQuickAdd}
            className="px-5 py-3 border-b border-slate-200/70 dark:border-slate-800/80 flex items-center gap-2"
          >
            <input
              type="text"
              value={quickTitle}
              maxLength={SCHEMA_LIMITS.TASK_TITLE_MAX}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Quick add task for today (PHT)..."
              className="flex-1 px-3 py-2 text-sm cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
            <button
              type="submit"
              disabled={addingQuick || !quickTitle.trim()}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Task
            </button>
          </form>

          <div className="flex-1 divide-y divide-slate-200/60 dark:divide-slate-800/80">
            {priorityQueue.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  No open tasks in your queue
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  Add a task above, or load a starter set of sample projects, a collaborator, tasks, and a logged session.
                </p>
                {tasks.length === 0 && projects.length === 0 && (
                  <button
                    type="button"
                    onClick={() => void handleSeedSample()}
                    disabled={seeding}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-950/80 rounded-lg transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {seeding ? 'Creating...' : 'Load Sample Workspace'}
                  </button>
                )}
              </div>
            ) : (
              priorityQueue.map((task) => {
                const proj = task.projectId ? projectMap[task.projectId] : undefined;
                const person = task.assigneeId ? personMap[task.assigneeId] : undefined;
                const isRunning = activeTimer?.taskId === task.id;
                const isEditingTitle = editingTaskId === task.id;

                return (
                  <div
                    key={task.id}
                    className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-100/50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        aria-label={`Mark "${task.title}" complete`}
                        onClick={() => void setTaskStatus(task.id, 'done')}
                        className="mt-0.5 w-4.5 h-4.5 rounded border border-slate-300 dark:border-slate-600 hover:border-blue-600 flex items-center justify-center shrink-0 transition-colors"
                      >
                        <Check className="w-3 h-3 text-transparent hover:text-blue-600" />
                      </button>

                      <div className="min-w-0 flex-1">
                        {isEditingTitle ? (
                          <input
                            type="text"
                            autoFocus
                            value={taskTitleDraft}
                            maxLength={SCHEMA_LIMITS.TASK_TITLE_MAX}
                            onChange={(e) => setTaskTitleDraft(e.target.value)}
                            onBlur={() => void commitInlineTaskTitle(task)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void commitInlineTaskTitle(task);
                              if (e.key === 'Escape') setEditingTaskId(null);
                            }}
                            className="w-full px-2 py-0.5 text-sm font-medium cadence-surface-subtle border border-blue-500 rounded text-slate-900 dark:text-slate-100"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (isVisitor) {
                                onNotify('Visitor mode can add & explore only. Log in to rename tasks.');
                                return;
                              }
                              setEditingTaskId(task.id);
                              setTaskTitleDraft(task.title);
                            }}
                            title={isVisitor ? 'Log in to rename tasks' : 'Click to rename inline'}
                            className="text-left text-sm font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-cyan-400 truncate block max-w-full"
                          >
                            {task.title}
                          </button>
                        )}
                        <div className="mt-0.5 flex items-center flex-wrap gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                          {proj && (
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="w-2 h-2 rounded-xs inline-block"
                                style={{ backgroundColor: proj.color }}
                              />
                              <span>{proj.name}</span>
                            </span>
                          )}
                          {proj && <span aria-hidden="true">·</span>}
                          {person && (
                            <>
                              <span>{person.name}</span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <select
                            aria-label={`Priority for ${task.title}`}
                            value={task.priority}
                            onChange={(e) =>
                              void setTaskPriority(task.id, e.target.value as TaskPriority)
                            }
                            className={`bg-transparent text-xs cursor-pointer focus:outline-none ${
                              task.priority === 'urgent'
                                ? 'text-red-600 dark:text-red-400 font-medium'
                                : task.priority === 'high'
                                  ? 'text-amber-600 dark:text-amber-400 font-medium'
                                  : ''
                            }`}
                          >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="urgent">Urgent</option>
                          </select>
                          {task.dueDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>Due {formatFriendlyDate(task.dueDate)}</span>
                            </>
                          )}
                          {task.totalTrackedSeconds > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {formatDurationShort(task.totalTrackedSeconds)} logged
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (isVisitor) {
                            onNotify('Visitor mode can add & explore only. Log in to edit tasks.');
                            return;
                          }
                          onEditTask(task);
                        }}
                        title={isVisitor ? 'Log in to edit tasks' : 'Edit full task details'}
                        aria-label="Edit task"
                        className={`p-2 rounded-lg border ${
                          isVisitor
                            ? 'border-slate-200/50 dark:border-slate-800/50 text-slate-300 dark:text-slate-600 cursor-not-allowed'
                            : 'border-slate-200/80 dark:border-slate-700/80 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onScheduleTask(task)}
                        title={
                          task.calendarEventId
                            ? 'Reschedule on Google Calendar'
                            : 'Schedule on Google Calendar'
                        }
                        aria-label="Schedule on Google Calendar"
                        className={`p-2 rounded-lg border transition-colors ${
                          task.calendarEventId
                            ? 'border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/30'
                            : 'border-slate-200/80 dark:border-slate-700/80 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={isRunning}
                        onClick={() => void handleStartTaskTimer(task)}
                        title={isRunning ? 'Currently tracking' : 'Start timer for this task'}
                        className={`h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                          isRunning
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>{isRunning ? 'Active' : 'Track'}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Today's Google Calendar */}
        <div className="lg:col-span-5 cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400 cadence-neon-text shrink-0" />
              <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100 cadence-neon-text truncate">
                Today&apos;s Google Calendar (PHT)
              </h2>
            </div>
            {hasCalendarToken && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onRefreshCalendar}
                  disabled={calendarLoading}
                  aria-label="Refresh Google Calendar"
                  className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg border border-slate-200/80 dark:border-slate-700/80"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${calendarLoading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={onNewCalendarEvent}
                  className="h-8 px-3 inline-flex items-center gap-1 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Event
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 p-5">
            {!hasCalendarToken ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-6 space-y-4">
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Connect Google Calendar
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                    Sign in with Google to display today&apos;s events in PHT, invite people, track meeting time, and push focus blocks.
                  </p>
                </div>
                <GoogleSignInButton
                  onClick={onReconnectCalendar}
                  label="Connect Google Calendar"
                />
              </div>
            ) : calendarError ? (
              <div className="space-y-3 py-4">
                <p className="text-sm text-red-600 dark:text-red-400">{calendarError}</p>
                <GoogleSignInButton
                  onClick={onReconnectCalendar}
                  label="Reconnect Google Calendar"
                />
              </div>
            ) : calendarLoading && calendarEvents.length === 0 ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-14 bg-slate-200/60 dark:bg-slate-800/70 rounded-lg animate-pulse"
                  />
                ))}
              </div>
            ) : calendarEvents.length === 0 ? (
              <div className="text-center py-8 space-y-3">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  No events scheduled today
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Your calendar is open. Schedule a task or create an event block.
                </p>
                <button
                  type="button"
                  onClick={onNewCalendarEvent}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/50 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-950/70"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Schedule Focus Block
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 rounded-lg">
                {calendarEvents.map((ev) => {
                  const isAllDay = Boolean(ev.start.date && !ev.start.dateTime);
                  const timeLabel = isAllDay
                    ? 'All day'
                    : `${formatTimeOfDay(ev.start.dateTime || '')} – ${formatTimeOfDay(ev.end.dateTime || '')}`;
                  return (
                    <div
                      key={ev.id}
                      className="p-3.5 flex items-start justify-between gap-3 hover:bg-slate-100/50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onEditCalendarEvent(ev)}
                          className="text-left text-sm font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-cyan-400 truncate block max-w-full"
                        >
                          {ev.summary}
                        </button>
                        <div className="mt-1 flex items-center flex-wrap gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums">{timeLabel}</span>
                          {ev.attendees && ev.attendees.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{ev.attendees.length} guest{ev.attendees.length > 1 ? 's' : ''}</span>
                            </>
                          )}
                          {ev.location && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[120px]">{ev.location}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditCalendarEvent(ev)}
                          title="Edit event"
                          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleStartEventTimer(ev)}
                          title="Track time on this event"
                          className="h-7 px-2 inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700/80 rounded-md hover:bg-slate-100/70 dark:hover:bg-slate-800"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>Track</span>
                        </button>
                        {ev.htmlLink && (
                          <a
                            href={ev.htmlLink}
                            target="_blank"
                            rel="noreferrer"
                            title="Open in Google Calendar"
                            aria-label="Open event in Google Calendar"
                            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
