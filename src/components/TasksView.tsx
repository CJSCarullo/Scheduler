import { useMemo, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Edit2,
  LayoutGrid,
  List,
  Play,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useWorkspaceActions } from '../lib/workspaceContext';
import { formatDurationShort } from '../lib/timeFormat';
import {
  type ActiveTimer,
  type ConfirmRequest,
  type Person,
  type Project,
  SCHEMA_LIMITS,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '../types/workspace';

interface TasksViewProps {
  uid: string;
  tasks: Task[];
  projects: Project[];
  people: Person[];
  activeTimer: ActiveTimer | null;
  onNewTask: () => void;
  onEditTask: (task: Task) => void;
  onScheduleTask: (task: Task) => void;
  onAddPerson: () => void;
  onRequestConfirm: (req: ConfirmRequest) => void;
  onNotify: (msg: string) => void;
}

const STATUS_COLUMNS: { id: TaskStatus; label: string }[] = [
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'done', label: 'Done' },
];

export function TasksView({
  uid,
  tasks,
  projects,
  people,
  activeTimer,
  onNewTask,
  onEditTask,
  onScheduleTask,
  onAddPerson,
  onRequestConfirm,
  onNotify,
}: TasksViewProps) {
  const {
    isVisitor,
    deleteTask,
    setTaskAssignee,
    setTaskPriority,
    setTaskStatus,
    startActiveTimer,
    updateTaskInline,
  } = useWorkspaceActions();
  const [viewMode, setViewMode] = useState<'list' | 'board'>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [personFilter, setPersonFilter] = useState('all');

  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [editingEstId, setEditingEstId] = useState<string | null>(null);
  const [estDraft, setEstDraft] = useState('30');

  const projectMap = useMemo(() => {
    const map: Record<string, Project> = {};
    for (const p of projects) map[p.id] = p;
    return map;
  }, [projects]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (projectFilter !== 'all' && (t.projectId || '') !== projectFilter) return false;
      if (personFilter !== 'all' && (t.assigneeId || '') !== personFilter) return false;
      if (q) {
        const matchTitle = t.title.toLowerCase().includes(q);
        const matchNotes = (t.notes || '').toLowerCase().includes(q);
        if (!matchTitle && !matchNotes) return false;
      }
      return true;
    });
  }, [tasks, search, statusFilter, projectFilter, personFilter]);

  const handleToggleDone = async (task: Task) => {
    const next: TaskStatus = task.status === 'done' ? 'todo' : 'done';
    await setTaskStatus(task.id, next);
  };

  const commitInlineTitle = async (task: Task) => {
    const trimmed = titleDraft.trim();
    setEditingTitleId(null);
    if (trimmed && trimmed !== task.title) {
      await updateTaskInline(task.id, { title: trimmed });
      onNotify('Task renamed.');
    }
  };

  const commitInlineEst = async (task: Task) => {
    setEditingEstId(null);
    const val = Math.min(SCHEMA_LIMITS.ESTIMATE_MINUTES_MAX, Math.max(0, Number(estDraft) || 0));
    if (val !== (task.estimatedMinutes ?? 0)) {
      await updateTaskInline(task.id, { estimatedMinutes: val });
      onNotify('Task estimate updated.');
    }
  };

  const handleTrackTask = async (task: Task) => {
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
    onNotify(`Tracking "${task.title}"`);
  };

  const handleDeleteTask = (task: Task) => {
    if (isVisitor) {
      onNotify('Visitor mode can add & explore only. Log in to delete tasks.');
      return;
    }
    onRequestConfirm({
      title: 'Delete Task',
      description: `Are you sure you want to permanently delete "${task.title}"?`,
      confirmLabel: 'Delete Task',
      destructive: true,
      onConfirm: async () => {
        await deleteTask(task.id);
        onNotify('Task deleted.');
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="w-full pl-9 pr-3 py-2 text-sm cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div className="flex items-center p-1 cadence-surface-subtle rounded-lg">
            {(['all', 'todo', 'in_progress', 'done'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {st === 'all'
                  ? 'All'
                  : st === 'todo'
                    ? 'To Do'
                    : st === 'in_progress'
                      ? 'In Progress'
                      : 'Done'}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="h-9 px-2.5 text-xs cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-700 dark:text-slate-200"
          >
            <option value="all">All projects</option>
            <option value="">No project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by person"
            value={personFilter}
            onChange={(e) => setPersonFilter(e.target.value)}
            className="h-9 px-2.5 text-xs cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-700 dark:text-slate-200"
          >
            <option value="all">All people</option>
            <option value="">Unassigned</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={onAddPerson}
            className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add Person
          </button>

          <div className="flex items-center p-1 cadence-surface-subtle rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              aria-label="Board view"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'board'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Board
            </button>
          </div>

          <button
            type="button"
            onClick={onNewTask}
            className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Task
          </button>
        </div>
      </div>

      {/* List View */}
      {viewMode === 'list' ? (
        <div className="cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl overflow-hidden">
          {filteredTasks.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                No tasks match your filters
              </p>
              <button
                type="button"
                onClick={onNewTask}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Task
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/70 dark:border-slate-700/70 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 pl-5 pr-3">Task &amp; Project</th>
                    <th className="py-3 px-3 whitespace-nowrap">Person</th>
                    <th className="py-3 px-3 whitespace-nowrap">Status</th>
                    <th className="py-3 px-3 whitespace-nowrap">Priority</th>
                    <th className="py-3 px-3 whitespace-nowrap">Due (PHT)</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Tracked / Est</th>
                    <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/80">
                  {filteredTasks.map((task) => {
                    const isRunning = activeTimer?.taskId === task.id;
                    const isEditingTitle = editingTitleId === task.id;
                    const isEditingEst = editingEstId === task.id;

                    return (
                      <tr
                        key={task.id}
                        className="hover:bg-slate-100/50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 pl-5 pr-3 min-w-[230px]">
                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              aria-label={`Toggle completion for "${task.title}"`}
                              onClick={() => void handleToggleDone(task)}
                              className={`mt-0.5 w-4.5 h-4.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                task.status === 'done'
                                  ? 'bg-blue-600 border-blue-600 text-white'
                                  : 'border-slate-300 dark:border-slate-600 hover:border-blue-600'
                              }`}
                            >
                              {task.status === 'done' && <Check className="w-3 h-3" />}
                            </button>
                            <div className="min-w-0 flex-1 space-y-1">
                              {isEditingTitle ? (
                                <input
                                  type="text"
                                  autoFocus
                                  value={titleDraft}
                                  maxLength={SCHEMA_LIMITS.TASK_TITLE_MAX}
                                  onChange={(e) => setTitleDraft(e.target.value)}
                                  onBlur={() => void commitInlineTitle(task)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') void commitInlineTitle(task);
                                    if (e.key === 'Escape') setEditingTitleId(null);
                                  }}
                                  className="w-full px-2 py-0.5 text-sm font-medium cadence-surface-subtle border border-blue-500 rounded text-slate-900 dark:text-slate-100"
                                />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isVisitor) {
                                      onNotify('Visitor mode can add & explore only. Log in to edit tasks.');
                                      return;
                                    }
                                    setEditingTitleId(task.id);
                                    setTitleDraft(task.title);
                                  }}
                                  title={isVisitor ? 'Log in to edit tasks' : 'Click to rename inline'}
                                  className={`text-left text-sm font-medium hover:text-blue-600 dark:hover:text-cyan-400 block w-full ${
                                    task.status === 'done'
                                      ? 'line-through text-slate-400 dark:text-slate-500'
                                      : 'text-slate-900 dark:text-slate-100'
                                  }`}
                                >
                                  {task.title}
                                </button>
                              )}

                              <select
                                aria-label={`Project for ${task.title}`}
                                value={task.projectId || ''}
                                onChange={(e) =>
                                  void updateTaskInline(task.id, { projectId: e.target.value })
                                }
                                className="text-[11px] px-1.5 py-0.5 cadence-surface-subtle border border-slate-200/70 dark:border-slate-700/70 rounded text-slate-600 dark:text-slate-300"
                              >
                                <option value="">No project</option>
                                {projects.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <select
                            aria-label={`Assignee for ${task.title}`}
                            value={task.assigneeId || ''}
                            onChange={(e) => void setTaskAssignee(task.id, e.target.value)}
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

                        <td className="py-3 px-3 whitespace-nowrap">
                          <select
                            aria-label={`Status for ${task.title}`}
                            value={task.status}
                            onChange={(e) =>
                              void setTaskStatus(task.id, e.target.value as TaskStatus)
                            }
                            className="text-xs px-2 py-1 cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-md text-slate-700 dark:text-slate-200"
                          >
                            <option value="todo">To Do</option>
                            <option value="in_progress">In Progress</option>
                            <option value="done">Done</option>
                          </select>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <select
                            aria-label={`Priority for ${task.title}`}
                            value={task.priority}
                            onChange={(e) =>
                              void setTaskPriority(task.id, e.target.value as TaskPriority)
                            }
                            className={`text-xs px-2 py-1 cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-md ${
                              task.priority === 'urgent'
                                ? 'text-red-600 dark:text-red-400 font-semibold'
                                : task.priority === 'high'
                                  ? 'text-amber-600 dark:text-amber-400 font-medium'
                                  : 'text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="urgent">Urgent</option>
                          </select>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <input
                            type="date"
                            aria-label={`Due date for ${task.title}`}
                            value={task.dueDate || ''}
                            onChange={(e) =>
                              void updateTaskInline(task.id, { dueDate: e.target.value })
                            }
                            className="text-xs px-2 py-1 font-mono cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-md text-slate-700 dark:text-slate-200"
                          />
                        </td>

                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          <span>{formatDurationShort(task.totalTrackedSeconds)} / </span>
                          {isEditingEst ? (
                            <input
                              type="number"
                              min={0}
                              max={SCHEMA_LIMITS.ESTIMATE_MINUTES_MAX}
                              autoFocus
                              value={estDraft}
                              onChange={(e) => setEstDraft(e.target.value)}
                              onBlur={() => void commitInlineEst(task)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void commitInlineEst(task);
                                if (e.key === 'Escape') setEditingEstId(null);
                              }}
                              className="w-14 px-1.5 py-0.5 text-xs font-mono cadence-surface-subtle border border-blue-500 rounded text-slate-900 dark:text-slate-100"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingEstId(task.id);
                                setEstDraft(String(task.estimatedMinutes ?? 0));
                              }}
                              title="Click to edit estimated minutes"
                              className="underline decoration-dotted underline-offset-2 hover:text-blue-600 dark:hover:text-cyan-400"
                            >
                              {task.estimatedMinutes ? `${task.estimatedMinutes}m` : '0m'}
                            </button>
                          )}
                        </td>

                        <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isRunning}
                              onClick={() => void handleTrackTask(task)}
                              title="Start timer"
                              className="p-1.5 text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 rounded-md disabled:opacity-40"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onScheduleTask(task)}
                              title="Schedule on Google Calendar"
                              className={`p-1.5 rounded-md ${
                                task.calendarEventId
                                  ? 'text-blue-600 dark:text-blue-400'
                                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                              }`}
                            >
                              <CalendarPlus className="w-3.5 h-3.5" />
                            </button>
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
                              onClick={() => handleDeleteTask(task)}
                              title={isVisitor ? 'Log in to delete tasks' : 'Delete task'}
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
      ) : (
        /* Board View */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
          {STATUS_COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                className="cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-slate-800/80">
                  <h3 className="text-sm font-semibold font-display text-slate-900 dark:text-slate-100 cadence-neon-text">
                    {col.label}
                  </h3>
                  <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                    {colTasks.length}
                  </span>
                </div>

                {colTasks.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400 dark:text-slate-500">
                    No tasks in {col.label}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {colTasks.map((task) => {
                      const proj = task.projectId ? projectMap[task.projectId] : undefined;
                      const person = people.find((p) => p.id === task.assigneeId);
                      const isEditingTitle = editingTitleId === task.id;
                      return (
                        <div
                          key={task.id}
                          className="p-3.5 cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg space-y-2.5"
                        >
                          {isEditingTitle ? (
                            <input
                              type="text"
                              autoFocus
                              value={titleDraft}
                              maxLength={SCHEMA_LIMITS.TASK_TITLE_MAX}
                              onChange={(e) => setTitleDraft(e.target.value)}
                              onBlur={() => void commitInlineTitle(task)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void commitInlineTitle(task);
                                if (e.key === 'Escape') setEditingTitleId(null);
                              }}
                              className="w-full px-2 py-0.5 text-sm font-medium cadence-surface border border-blue-500 rounded text-slate-900 dark:text-slate-100"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                if (isVisitor) {
                                  onNotify('Visitor mode can add & explore only. Log in to edit tasks.');
                                  return;
                                }
                                setEditingTitleId(task.id);
                                setTaskTitleDraftSafe(task.title, setTitleDraft);
                              }}
                              className="text-left text-sm font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-cyan-400 block w-full"
                            >
                              {task.title}
                            </button>
                          )}

                          <div className="flex items-center flex-wrap gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                            {proj && (
                              <span className="inline-flex items-center gap-1">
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
                            <span>{task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}</span>
                            {task.totalTrackedSeconds > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {formatDurationShort(task.totalTrackedSeconds)}
                                </span>
                              </>
                            )}
                          </div>

                          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-2">
                            <select
                              aria-label={`Move ${task.title}`}
                              value={task.status}
                              onChange={(e) =>
                                void setTaskStatus(task.id, e.target.value as TaskStatus)
                              }
                              className="text-xs px-2 py-1 cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-md text-slate-700 dark:text-slate-200"
                            >
                              <option value="todo">To Do</option>
                              <option value="in_progress">In Progress</option>
                              <option value="done">Done</option>
                            </select>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  if (isVisitor) {
                                    onNotify('Visitor mode can add & explore only. Log in to edit tasks.');
                                    return;
                                  }
                                  onEditTask(task);
                                }}
                                title={isVisitor ? 'Log in to edit task' : 'Edit task'}
                                className={`p-1.5 ${
                                  isVisitor
                                    ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
                                }`}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onScheduleTask(task)}
                                title="Schedule on Google Calendar"
                                className="p-1.5 text-slate-500 hover:text-blue-600 dark:text-slate-400"
                              >
                                <CalendarPlus className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleTrackTask(task)}
                                title="Start timer"
                                className="p-1.5 text-slate-500 hover:text-blue-600 dark:text-slate-400"
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function setTaskTitleDraftSafe(title: string, setter: (v: string) => void) {
  setter(title);
}
