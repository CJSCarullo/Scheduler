import { useMemo, useState } from 'react';
import { CalendarPlus, DollarSign, Download, Edit2, Play, Plus, Trash2 } from 'lucide-react';
import { useWorkspaceActions } from '../lib/workspaceContext';
import {
  exportTimeEntriesCsv,
  formatDurationShort,
  formatHoursDecimal,
  formatTimeOfDay,
  getWeekDateKeys,
  PHT_TIMEZONE,
  toLocalDateKey,
} from '../lib/timeFormat';
import {
  type ConfirmRequest,
  type Person,
  type Project,
  SCHEMA_LIMITS,
  type Task,
  type TimeEntry,
} from '../types/workspace';

interface TimeLogViewProps {
  uid: string;
  entries: TimeEntry[];
  projects: Project[];
  tasks: Task[];
  people: Person[];
  hasCalendarToken: boolean;
  onOpenManualEntry: (entry: TimeEntry | null) => void;
  onPushEntryToCalendar: (entry: TimeEntry) => void;
  onRequestConfirm: (req: ConfirmRequest) => void;
  onNotify: (msg: string) => void;
}

export function TimeLogView({
  uid,
  entries,
  projects,
  tasks,
  people,
  hasCalendarToken,
  onOpenManualEntry,
  onPushEntryToCalendar,
  onRequestConfirm,
  onNotify,
}: TimeLogViewProps) {
  const { isVisitor, deleteTimeEntry, startActiveTimer, updateTimeEntryInline } =
    useWorkspaceActions();
  const [rangeFilter, setRangeFilter] = useState<'today' | 'week' | 'all'>('week');
  const [projectFilter, setProjectFilter] = useState('all');
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [descDraft, setDescDraft] = useState('');

  const todayKey = toLocalDateKey(new Date());
  const weekKeys = useMemo(() => getWeekDateKeys(todayKey), [todayKey]);

  const projectMap = useMemo(() => {
    const map: Record<string, Project> = {};
    for (const p of projects) map[p.id] = p;
    return map;
  }, [projects]);

  const taskMap = useMemo(() => {
    const map: Record<string, Task> = {};
    for (const t of tasks) map[t.id] = t;
    return map;
  }, [tasks]);

  const personMap = useMemo(() => {
    const map: Record<string, Person> = {};
    for (const p of people) map[p.id] = p;
    return map;
  }, [people]);

  const filteredEntries = useMemo(() => {
    const weekSet = new Set(weekKeys);
    return entries.filter((entry) => {
      const dateKey = toLocalDateKey(new Date(entry.startTime));
      if (rangeFilter === 'today' && dateKey !== todayKey) return false;
      if (rangeFilter === 'week' && !weekSet.has(dateKey)) return false;
      if (projectFilter !== 'all' && (entry.projectId || '') !== projectFilter) return false;
      return true;
    });
  }, [entries, rangeFilter, projectFilter, todayKey, weekKeys]);

  const summary = useMemo(() => {
    let totalSec = 0;
    let billableSec = 0;
    let billableAmt = 0;
    const byDay: Record<string, number> = {};
    for (const k of weekKeys) byDay[k] = 0;

    for (const e of filteredEntries) {
      totalSec += e.durationSeconds;
      if (e.billable) {
        billableSec += e.durationSeconds;
        const proj = e.projectId ? projectMap[e.projectId] : undefined;
        if (proj?.hourlyRate) {
          billableAmt += (e.durationSeconds / 3600) * proj.hourlyRate;
        }
      }
      const dk = toLocalDateKey(new Date(e.startTime));
      if (dk in byDay) {
        byDay[dk] += e.durationSeconds;
      }
    }

    const maxDaySec = Math.max(3600, ...Object.values(byDay));
    return { totalSec, billableSec, billableAmt, byDay, maxDaySec };
  }, [filteredEntries, weekKeys, projectMap]);

  const commitInlineDescription = async (entry: TimeEntry) => {
    const trimmed = descDraft.trim();
    setEditingEntryId(null);
    if (trimmed && trimmed !== entry.description) {
      await updateTimeEntryInline(entry.id, { description: trimmed });
      onNotify('Time entry updated.');
    }
  };

  const handleResumeEntry = async (entry: TimeEntry) => {
    await startActiveTimer(uid, {
      description: entry.description.slice(0, SCHEMA_LIMITS.ENTRY_DESC_MAX),
      projectId: entry.projectId || '',
      taskId: entry.taskId || '',
      assigneeId: entry.assigneeId || '',
      billable: entry.billable,
      mode: 'stopwatch',
      targetMinutes: 0,
    });
    onNotify(`Resumed timer for "${entry.description}"`);
  };

  const handleDelete = (entry: TimeEntry) => {
    if (isVisitor) {
      onNotify('Visitor mode can add & explore only. Log in to delete time entries.');
      return;
    }
    onRequestConfirm({
      title: 'Delete Time Entry',
      description: `Remove "${entry.description}" (${formatDurationShort(entry.durationSeconds)}) from your time log?`,
      confirmLabel: 'Delete Entry',
      destructive: true,
      onConfirm: async () => {
        await deleteTimeEntry(entry.id);
        onNotify('Time entry deleted.');
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center p-1 cadence-surface-subtle rounded-lg">
            {(['today', 'week', 'all'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRangeFilter(r)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  rangeFilter === r
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {r === 'today' ? 'Today' : r === 'week' ? 'This Week' : 'All Logged'}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter entries by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="h-9 px-3 text-xs cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-700 dark:text-slate-200"
          >
            <option value="all">All projects</option>
            <option value="">No project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={filteredEntries.length === 0}
            onClick={() => exportTimeEntriesCsv(filteredEntries, projectMap, taskMap, personMap)}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-lg disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => onOpenManualEntry(null)}
            className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Log Time
          </button>
        </div>
      </div>

      {/* Summary + Weekly Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-4 cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-5 flex flex-col justify-between gap-5">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Logged ({rangeFilter === 'today' ? 'Today' : rangeFilter === 'week' ? 'This Week' : 'All'})
            </p>
            <p className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 cadence-neon-text">
              {formatDurationShort(summary.totalSec)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200/70 dark:border-slate-800/80">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Billable Hours</p>
              <p className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 cadence-neon-text">
                {formatHoursDecimal(summary.billableSec)}h
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Billable Value</p>
              <p className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 cadence-neon-text">
                ${summary.billableAmt.toFixed(2)}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold font-display text-slate-900 dark:text-slate-100 cadence-neon-text">
              Weekly Focus Distribution (PHT)
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              Mon – Sun
            </span>
          </div>

          <div className="grid grid-cols-7 gap-3 items-end h-32 pt-2">
            {weekKeys.map((dk) => {
              const sec = summary.byDay[dk] || 0;
              const pct = Math.round((sec / summary.maxDaySec) * 100);
              const [y, m, d] = dk.split('-').map(Number);
              const label = new Intl.DateTimeFormat('en-PH', {
                timeZone: 'UTC',
                weekday: 'short',
              }).format(new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0)));
              const isToday = dk === todayKey;
              return (
                <div key={dk} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {sec > 0 ? `${formatHoursDecimal(sec)}h` : '0h'}
                  </span>
                  <div className="w-full max-w-[36px] flex-1 cadence-surface-subtle rounded-md flex items-end overflow-hidden">
                    <div
                      className={`w-full transition-all duration-300 ${
                        isToday ? 'bg-blue-600' : 'bg-blue-500/70 dark:bg-blue-500/60'
                      }`}
                      style={{ height: `${Math.max(sec > 0 ? 6 : 0, pct)}%` }}
                    />
                  </div>
                  <span
                    className={`text-xs ${
                      isToday
                        ? 'font-semibold text-blue-600 dark:text-blue-400 cadence-neon-text'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Time Entries Table */}
      <div className="cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl overflow-hidden">
        {filteredEntries.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              No time entries logged in this range
            </p>
            <button
              type="button"
              onClick={() => onOpenManualEntry(null)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              Log First Entry
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/70 dark:border-slate-700/70 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 pl-5 pr-3">Work Description</th>
                  <th className="py-3 px-3 whitespace-nowrap">Project</th>
                  <th className="py-3 px-3 whitespace-nowrap">Person</th>
                  <th className="py-3 px-3 whitespace-nowrap">Time Window (PHT)</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Duration</th>
                  <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/80">
                {filteredEntries.map((entry) => {
                  const task = entry.taskId ? taskMap[entry.taskId] : undefined;
                  const dateLabel = new Intl.DateTimeFormat('en-PH', {
                    timeZone: PHT_TIMEZONE,
                    month: 'short',
                    day: 'numeric',
                  }).format(new Date(entry.startTime));
                  const isEditingDesc = editingEntryId === entry.id;

                  return (
                    <tr
                      key={entry.id}
                      className="hover:bg-slate-100/50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 pl-5 pr-3 min-w-[220px]">
                        {isEditingDesc ? (
                          <input
                            type="text"
                            autoFocus
                            value={descDraft}
                            maxLength={SCHEMA_LIMITS.ENTRY_DESC_MAX}
                            onChange={(e) => setDescDraft(e.target.value)}
                            onBlur={() => void commitInlineDescription(entry)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void commitInlineDescription(entry);
                              if (e.key === 'Escape') setEditingEntryId(null);
                            }}
                            className="w-full px-2 py-0.5 text-sm font-medium cadence-surface-subtle border border-blue-500 rounded text-slate-900 dark:text-slate-100"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (isVisitor) {
                                onNotify('Visitor mode can add & explore only. Log in to edit entries.');
                                return;
                              }
                              setEditingEntryId(entry.id);
                              setDescDraft(entry.description);
                            }}
                            title={isVisitor ? 'Log in to edit entries' : 'Click to edit description inline'}
                            className="text-left text-sm font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-cyan-400"
                          >
                            {entry.description}
                          </button>
                        )}
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span>{dateLabel}</span>
                          {task && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[180px]">{task.title}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() =>
                              void updateTimeEntryInline(entry.id, { billable: !entry.billable })
                            }
                            className={`inline-flex items-center gap-0.5 font-medium ${
                              entry.billable
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
                            }`}
                          >
                            <DollarSign className="w-3 h-3" />
                            {entry.billable ? 'Billable' : 'Non-billable'}
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-xs whitespace-nowrap">
                        <select
                          aria-label={`Project for ${entry.description}`}
                          value={entry.projectId || ''}
                          onChange={(e) =>
                            void updateTimeEntryInline(entry.id, { projectId: e.target.value })
                          }
                          className="text-xs max-w-[140px] px-2 py-1 cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-md text-slate-700 dark:text-slate-200"
                        >
                          <option value="">No project</option>
                          {projects.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3 px-3 text-xs whitespace-nowrap">
                        <select
                          aria-label={`Person for ${entry.description}`}
                          value={entry.assigneeId || ''}
                          onChange={(e) =>
                            void updateTimeEntryInline(entry.id, { assigneeId: e.target.value })
                          }
                          className="text-xs max-w-[130px] px-2 py-1 cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-md text-slate-700 dark:text-slate-200"
                        >
                          <option value="">Unassigned</option>
                          {people.map((person) => (
                            <option key={person.id} value={person.id}>
                              {person.name}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3 px-3 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenManualEntry(entry)}
                          title="Edit start & end times"
                          className="hover:text-blue-600 dark:hover:text-cyan-400 underline decoration-dotted underline-offset-2"
                        >
                          {formatTimeOfDay(entry.startTime)} – {formatTimeOfDay(entry.endTime)}
                        </button>
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100 cadence-neon-text whitespace-nowrap">
                        {formatDurationShort(entry.durationSeconds)}
                      </td>

                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleResumeEntry(entry)}
                            title="Resume tracking this work"
                            className="p-1.5 text-slate-500 hover:text-blue-600 dark:text-slate-400 rounded-md"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </button>
                          {hasCalendarToken && !entry.calendarEventId && (
                            <button
                              type="button"
                              onClick={() => onPushEntryToCalendar(entry)}
                              title="Log session to Google Calendar"
                              className="p-1.5 text-slate-500 hover:text-blue-600 dark:text-slate-400 rounded-md"
                            >
                              <CalendarPlus className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (isVisitor) {
                                onNotify('Visitor mode can add & explore only. Log in to edit entries.');
                                return;
                              }
                              onOpenManualEntry(entry);
                            }}
                            title={isVisitor ? 'Log in to edit entries' : 'Edit full entry'}
                            className={`p-1.5 rounded-md ${
                              isVisitor
                                ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                            }`}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(entry)}
                            title={isVisitor ? 'Log in to delete entries' : 'Delete entry'}
                            className={`p-1.5 rounded-md ${
                              isVisitor
                                ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                                : 'text-slate-400 hover:text-red-600 dark:hover:text-red-400'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
