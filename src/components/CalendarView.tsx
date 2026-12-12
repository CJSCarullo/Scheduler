import { useMemo } from 'react';
import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Play,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useWorkspaceActions } from '../lib/workspaceContext';
import {
  addDaysToDateKey,
  formatTimeOfDay,
  getWeekDateKeys,
  PHT_TIMEZONE,
  toLocalDateKey,
} from '../lib/timeFormat';
import {
  type CalendarEventItem,
  type CalendarListItem,
  type Project,
  SCHEMA_LIMITS,
  type Task,
} from '../types/workspace';
import { GoogleSignInButton } from './GoogleSignInButton';

interface CalendarViewProps {
  uid: string;
  anchorDateKey: string;
  onChangeAnchorDate: (dateKey: string) => void;
  calendars: CalendarListItem[];
  selectedCalendarId: string;
  onChangeCalendarId: (calId: string) => void;
  events: CalendarEventItem[];
  loading: boolean;
  error: string | null;
  hasCalendarToken: boolean;
  tasks: Task[];
  projects: Project[];
  onReconnectCalendar: () => void;
  onRefresh: () => void;
  onNewEvent: (dateKey?: string) => void;
  onEditEvent: (ev: CalendarEventItem) => void;
  onEditTask: (task: Task) => void;
  onScheduleTask: (task: Task) => void;
  onNotify: (msg: string) => void;
}

export function CalendarView({
  uid,
  anchorDateKey,
  onChangeAnchorDate,
  calendars,
  selectedCalendarId,
  onChangeCalendarId,
  events,
  loading,
  error,
  hasCalendarToken,
  tasks,
  projects,
  onReconnectCalendar,
  onRefresh,
  onNewEvent,
  onEditEvent,
  onEditTask,
  onScheduleTask,
  onNotify,
}: CalendarViewProps) {
  const { isVisitor, startActiveTimer } = useWorkspaceActions();
  const todayKey = toLocalDateKey(new Date());
  const weekKeys = useMemo(() => getWeekDateKeys(anchorDateKey), [anchorDateKey]);

  const projectMap = useMemo(() => {
    const map: Record<string, Project> = {};
    for (const p of projects) map[p.id] = p;
    return map;
  }, [projects]);

  const eventsByDay = useMemo(() => {
    const grouped: Record<string, CalendarEventItem[]> = {};
    for (const k of weekKeys) grouped[k] = [];
    for (const ev of events) {
      const startStr = ev.start.dateTime || ev.start.date;
      if (!startStr) continue;
      const dk = ev.start.date ? ev.start.date : toLocalDateKey(new Date(startStr));
      if (grouped[dk]) {
        grouped[dk].push(ev);
      }
    }
    return grouped;
  }, [events, weekKeys]);

  const unscheduledTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'done' && !t.calendarEventId).slice(0, 10),
    [tasks]
  );

  const handleTrackEvent = async (ev: CalendarEventItem) => {
    await startActiveTimer(uid, {
      description: ev.summary.slice(0, SCHEMA_LIMITS.ENTRY_DESC_MAX),
      projectId: '',
      taskId: '',
      billable: false,
      mode: 'stopwatch',
      targetMinutes: 0,
    });
    onNotify(`Tracking "${ev.summary}"`);
  };

  if (!hasCalendarToken) {
    return (
      <div className="cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-10 text-center space-y-5 max-w-xl mx-auto mt-6">
        <div className="space-y-2">
          <h2 className="text-lg font-semibold font-display text-slate-900 dark:text-slate-100 cadence-neon-text">
            {isVisitor ? 'Google Calendar (Log In Required)' : 'Connect Google Calendar'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {isVisitor
              ? 'Visitors can explore tasks and time tracking in temporary demo mode. Log in with Google as an owner or employee to view and edit live Google Calendar events.'
              : 'Authorize access with your Google account to view your weekly schedule in PHT, create or edit events, invite people, and book focus blocks for your tasks.'}
          </p>
        </div>
        <div className="flex justify-center">
          <GoogleSignInButton
            onClick={onReconnectCalendar}
            label={isVisitor ? 'Log In with Google to Sync Calendar' : 'Sign in with Google to Sync Calendar'}
          />
        </div>
      </div>
    );
  }

  const weekStartLabel = (() => {
    const [y, m, d] = weekKeys[0].split('-').map(Number);
    const [y2, m2, d2] = weekKeys[6].split('-').map(Number);
    const fmt = new Intl.DateTimeFormat('en-PH', {
      timeZone: 'UTC',
      month: 'short',
      day: 'numeric',
    });
    const fmtEnd = new Intl.DateTimeFormat('en-PH', {
      timeZone: 'UTC',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    return `${fmt.format(new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12)))} – ${fmtEnd.format(
      new Date(Date.UTC(y2, (m2 || 1) - 1, d2 || 1, 12))
    )} (PHT)`;
  })();

  return (
    <div className="space-y-5">
      {/* Calendar Controls */}
      <div className="cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChangeAnchorDate(addDaysToDateKey(anchorDateKey, -7))}
              aria-label="Previous week"
              className="p-2 border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onChangeAnchorDate(todayKey)}
              className="h-9 px-3 text-xs font-medium border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Today (PHT)
            </button>
            <button
              type="button"
              onClick={() => onChangeAnchorDate(addDaysToDateKey(anchorDateKey, 7))}
              aria-label="Next week"
              className="p-2 border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <span className="text-sm font-semibold font-display text-slate-900 dark:text-slate-100 cadence-neon-text px-1">
            {weekStartLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {calendars.length > 0 && (
            <select
              aria-label="Select Google Calendar"
              value={selectedCalendarId}
              onChange={(e) => onChangeCalendarId(e.target.value)}
              className="h-9 max-w-[220px] px-3 text-xs cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-700 dark:text-slate-200"
            >
              {calendars.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.summary} {c.primary ? '(Primary)' : ''}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Refresh calendar"
            className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Sync
          </button>

          <button
            type="button"
            onClick={() => onNewEvent(anchorDateKey)}
            className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Event
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50/90 dark:bg-red-950/70 border border-red-200 dark:border-red-900 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
          <GoogleSignInButton onClick={onReconnectCalendar} label="Reconnect Google Calendar" />
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* 7-Day Week Agenda */}
        <div className="xl:col-span-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {weekKeys.map((dk) => {
            const [y, m, d] = dk.split('-').map(Number);
            const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
            const weekday = new Intl.DateTimeFormat('en-PH', {
              timeZone: PHT_TIMEZONE,
              weekday: 'short',
            }).format(dt);
            const dayNum = d;
            const isToday = dk === todayKey;
            const dayEvents = eventsByDay[dk] || [];

            return (
              <div
                key={dk}
                className={`cadence-surface border rounded-xl p-3 flex flex-col min-h-[260px] ${
                  isToday
                    ? 'border-blue-500/80 dark:border-cyan-400/70'
                    : 'border-slate-200/80 dark:border-slate-700/80'
                }`}
              >
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-200/70 dark:border-slate-800/80">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{weekday}</p>
                    <p
                      className={`text-base font-bold font-mono tabular-nums ${
                        isToday
                          ? 'text-blue-600 dark:text-cyan-400 cadence-neon-text'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {dayNum}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNewEvent(dk)}
                    title={`Add event on ${dk}`}
                    aria-label={`Add event on ${dk}`}
                    className="p-1 text-slate-400 hover:text-blue-600 dark:hover:text-cyan-400 rounded"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex-1 space-y-2">
                  {dayEvents.length === 0 ? (
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 py-4 text-center">
                      Open day
                    </p>
                  ) : (
                    dayEvents.map((ev) => {
                      const isAllDay = Boolean(ev.start.date && !ev.start.dateTime);
                      return (
                        <div
                          key={ev.id}
                          className="p-2 cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg space-y-1.5 group"
                        >
                          <button
                            type="button"
                            onClick={() => onEditEvent(ev)}
                            className="text-left text-xs font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-cyan-400 line-clamp-2 w-full"
                          >
                            {ev.summary}
                          </button>

                          {ev.attendees && ev.attendees.length > 0 && (
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              {ev.attendees.length} guest{ev.attendees.length > 1 ? 's' : ''}
                            </p>
                          )}

                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                              {isAllDay ? 'All day' : formatTimeOfDay(ev.start.dateTime || '')}
                            </span>

                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => void handleTrackEvent(ev)}
                                title="Start timer"
                                className="p-1 text-slate-400 hover:text-blue-600 dark:hover:text-cyan-400"
                              >
                                <Play className="w-3 h-3 fill-current" />
                              </button>
                              {ev.htmlLink && (
                                <a
                                  href={ev.htmlLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="Open in Google Calendar"
                                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Unscheduled Tasks Sidebar */}
        <div className="xl:col-span-3 cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-4 space-y-3">
          <div className="pb-2 border-b border-slate-200/70 dark:border-slate-800/80">
            <h3 className="text-sm font-semibold font-display text-slate-900 dark:text-slate-100 cadence-neon-text">
              Unscheduled Tasks
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click a task to edit, or book it onto Google Calendar
            </p>
          </div>

          {unscheduledTasks.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400 dark:text-slate-500">
              All open tasks are scheduled or completed.
            </p>
          ) : (
            <div className="space-y-2">
              {unscheduledTasks.map((task) => {
                const proj = task.projectId ? projectMap[task.projectId] : undefined;
                return (
                  <div
                    key={task.id}
                    className="p-3 cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg flex items-start justify-between gap-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      className="min-w-0 text-left flex-1"
                    >
                      <p className="text-xs font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-cyan-400 truncate">
                        {task.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {proj ? `${proj.name} · ` : ''}
                        {task.estimatedMinutes ? `${task.estimatedMinutes}m est` : 'No estimate'}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onScheduleTask(task)}
                      title="Schedule on Google Calendar"
                      className="p-1.5 text-blue-600 dark:text-cyan-400 hover:bg-blue-50/70 dark:hover:bg-blue-950/50 rounded-md shrink-0"
                    >
                      <CalendarPlus className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
