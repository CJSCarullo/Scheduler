import { useEffect, useState } from 'react';
import { Plus, Trash2, UserPlus, X } from 'lucide-react';
import { useWorkspaceActions } from '../lib/workspaceContext';
import {
  phtDateTimeInputToIso,
  toLocalDateKey,
  toLocalDateTimeInput,
} from '../lib/timeFormat';
import {
  type CalendarAttendee,
  type CalendarEventItem,
  type CalendarListItem,
  type Person,
  type Project,
  SCHEMA_LIMITS,
  type Task,
  type TaskPriority,
  type TaskStatus,
  type TimeEntry,
} from '../types/workspace';

const SWATCH_COLORS = [
  '#2563EB',
  '#0D9488',
  '#D97706',
  '#7C3AED',
  '#DC2626',
  '#475569',
];

// --- Person Modal ---
interface PersonModalProps {
  open: boolean;
  uid: string;
  person: Person | null;
  onClose: () => void;
  onCreated?: (personId: string) => void;
  onNotify: (msg: string) => void;
}

export function PersonModal({
  open,
  uid,
  person,
  onClose,
  onCreated,
  onNotify,
}: PersonModalProps) {
  const { createPerson, updatePerson } = useWorkspaceActions();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('');
  const [color, setColor] = useState('#2563EB');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (person) {
      setName(person.name);
      setEmail(person.email || '');
      setRole(person.role || '');
      setColor(person.color);
    } else {
      setName('');
      setEmail('');
      setRole('');
      setColor('#2563EB');
    }
  }, [open, person]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (person) {
        await updatePerson(person.id, { name, email, role, color });
        onNotify('Person updated.');
      } else {
        const newId = await createPerson(uid, { name, email, role, color });
        onNotify(`${name.trim()} added.`);
        if (onCreated) onCreated(newId);
      }
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save person.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
            {person ? 'Edit Person' : 'Add Person'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Full name
            </label>
            <input
              type="text"
              required
              autoFocus
              maxLength={SCHEMA_LIMITS.PERSON_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Maria Santos"
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Email (used for Google Calendar invites)
            </label>
            <input
              type="email"
              maxLength={SCHEMA_LIMITS.PERSON_EMAIL_MAX}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="maria@company.com"
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Role or team (optional)
            </label>
            <input
              type="text"
              maxLength={SCHEMA_LIMITS.PERSON_ROLE_MAX}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. Designer, Client, Engineer"
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
              Badge color
            </label>
            <div className="flex items-center gap-2.5">
              {SWATCH_COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  aria-label={`Select color ${swatch}`}
                  className={`w-7 h-7 rounded-md transition-transform ${
                    color === swatch
                      ? 'ring-2 ring-offset-2 ring-blue-600 dark:ring-offset-slate-900 scale-105'
                      : ''
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60"
            >
              {saving ? 'Saving...' : person ? 'Save Person' : 'Add Person'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// --- Task Modal ---
interface TaskModalProps {
  open: boolean;
  uid: string;
  task: Task | null;
  projects: Project[];
  people: Person[];
  onClose: () => void;
  onAddPersonClick: () => void;
  onNotify: (msg: string) => void;
}

export function TaskModal({
  open,
  uid,
  task,
  projects,
  people,
  onClose,
  onAddPersonClick,
  onNotify,
}: TaskModalProps) {
  const { createTask, updateTask } = useWorkspaceActions();
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [projectId, setProjectId] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState('30');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (task) {
      setTitle(task.title);
      setNotes(task.notes || '');
      setStatus(task.status);
      setPriority(task.priority);
      setProjectId(task.projectId || '');
      setAssigneeId(task.assigneeId || '');
      setDueDate(task.dueDate || '');
      setEstimatedMinutes(String(task.estimatedMinutes ?? 30));
    } else {
      setTitle('');
      setNotes('');
      setStatus('todo');
      setPriority('medium');
      setProjectId('');
      setAssigneeId('');
      setDueDate(toLocalDateKey(new Date()));
      setEstimatedMinutes('30');
    }
  }, [open, task]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const est = Math.min(SCHEMA_LIMITS.ESTIMATE_MINUTES_MAX, Math.max(0, Number(estimatedMinutes) || 0));
      if (task) {
        await updateTask(task.id, {
          title,
          notes,
          status,
          priority,
          projectId,
          assigneeId,
          dueDate,
          estimatedMinutes: est,
        });
        onNotify('Task updated.');
      } else {
        await createTask(uid, {
          title,
          notes,
          status,
          priority,
          projectId,
          assigneeId,
          dueDate,
          estimatedMinutes: est,
        });
        onNotify('Task created.');
      }
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save task.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
            {task ? 'Edit Task' : 'New Task'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Task title
            </label>
            <input
              type="text"
              required
              autoFocus
              maxLength={SCHEMA_LIMITS.TASK_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to get done?"
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Project
              </label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="">No project</option>
                {projects
                  .filter((p) => !p.archived || p.id === projectId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Assigned Person
                </label>
                <button
                  type="button"
                  onClick={onAddPersonClick}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <UserPlus className="w-3 h-3" />
                  Add person
                </button>
              </div>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="">Unassigned</option>
                {people.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Due (PHT)
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Est (min)
              </label>
              <input
                type="number"
                min={0}
                max={SCHEMA_LIMITS.ESTIMATE_MINUTES_MAX}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Notes
            </label>
            <textarea
              rows={3}
              maxLength={SCHEMA_LIMITS.TASK_NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional context, checklist, or links..."
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-60"
            >
              {saving ? 'Saving...' : task ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// --- Manual Time Entry Modal ---
interface ManualTimeModalProps {
  open: boolean;
  uid: string;
  entry: TimeEntry | null;
  projects: Project[];
  tasks: Task[];
  people: Person[];
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function ManualTimeModal({
  open,
  uid,
  entry,
  projects,
  tasks,
  people,
  onClose,
  onNotify,
}: ManualTimeModalProps) {
  const { createManualTimeEntry, updateTimeEntry } = useWorkspaceActions();
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [startLocal, setStartLocal] = useState('');
  const [endLocal, setEndLocal] = useState('');
  const [billable, setBillable] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (entry) {
      setDescription(entry.description);
      setProjectId(entry.projectId || '');
      setTaskId(entry.taskId || '');
      setAssigneeId(entry.assigneeId || '');
      setStartLocal(toLocalDateTimeInput(entry.startTime));
      setEndLocal(toLocalDateTimeInput(entry.endTime));
      setBillable(entry.billable);
    } else {
      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
      setDescription('');
      setProjectId('');
      setTaskId('');
      setAssigneeId('');
      setStartLocal(toLocalDateTimeInput(oneHourAgo.toISOString()));
      setEndLocal(toLocalDateTimeInput(now.toISOString()));
      setBillable(false);
    }
  }, [open, entry]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    setSaving(true);
    try {
      const startIso = phtDateTimeInputToIso(startLocal);
      const endIso = phtDateTimeInputToIso(endLocal);
      if (entry) {
        await updateTimeEntry(entry.id, {
          description,
          projectId,
          taskId,
          assigneeId,
          startTime: startIso,
          endTime: endIso,
          billable,
        });
        onNotify('Time entry updated.');
      } else {
        await createManualTimeEntry(uid, {
          description,
          projectId,
          taskId,
          assigneeId,
          startTime: startIso,
          endTime: endIso,
          billable,
        });
        onNotify('Manual time entry logged.');
      }
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save time entry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
            {entry ? 'Edit Time Entry' : 'Log Manual Time (PHT)'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Work description
            </label>
            <input
              type="text"
              required
              autoFocus
              maxLength={SCHEMA_LIMITS.ENTRY_DESC_MAX}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summary of work completed"
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Project
              </label>
              <select
                value={projectId}
                onChange={(e) => {
                  const id = e.target.value;
                  setProjectId(id);
                  const proj = projects.find((p) => p.id === id);
                  if (proj) setBillable(proj.billable);
                }}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="">No project</option>
                {projects
                  .filter((p) => !p.archived || p.id === projectId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Task
              </label>
              <select
                value={taskId}
                onChange={(e) => {
                  const id = e.target.value;
                  setTaskId(id);
                  const t = tasks.find((item) => item.id === id);
                  if (t) {
                    if (!description.trim()) setDescription(t.title.slice(0, SCHEMA_LIMITS.ENTRY_DESC_MAX));
                    if (t.projectId) setProjectId(t.projectId);
                    if (t.assigneeId) setAssigneeId(t.assigneeId);
                  }
                }}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="">No task</option>
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Person
              </label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="">Unassigned</option>
                {people.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Start time (PHT)
              </label>
              <input
                type="datetime-local"
                required
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                End time (PHT)
              </label>
              <input
                type="datetime-local"
                required
                value={endLocal}
                onChange={(e) => setEndLocal(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={billable}
              onChange={(e) => setBillable(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Mark as billable time</span>
          </label>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60"
            >
              {saving ? 'Saving...' : entry ? 'Save Entry' : 'Log Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// --- Project Modal ---
interface ProjectModalProps {
  open: boolean;
  uid: string;
  project: Project | null;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function ProjectModal({ open, uid, project, onClose, onNotify }: ProjectModalProps) {
  const { createProject, updateProject } = useWorkspaceActions();
  const [name, setName] = useState('');
  const [client, setClient] = useState('');
  const [color, setColor] = useState('#2563EB');
  const [billable, setBillable] = useState(false);
  const [hourlyRate, setHourlyRate] = useState('0');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (project) {
      setName(project.name);
      setClient(project.client || '');
      setColor(project.color);
      setBillable(project.billable);
      setHourlyRate(String(project.hourlyRate ?? 0));
    } else {
      setName('');
      setClient('');
      setColor('#2563EB');
      setBillable(false);
      setHourlyRate('0');
    }
  }, [open, project]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const rate = Math.min(SCHEMA_LIMITS.HOURLY_RATE_MAX, Math.max(0, Number(hourlyRate) || 0));
      if (project) {
        await updateProject(project.id, { name, client, color, billable, hourlyRate: rate });
        onNotify('Project updated.');
      } else {
        await createProject(uid, { name, client, color, billable, hourlyRate: rate });
        onNotify('Project created.');
      }
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save project.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
            {project ? 'Edit Project' : 'New Project'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Project name
            </label>
            <input
              type="text"
              required
              autoFocus
              maxLength={SCHEMA_LIMITS.PROJECT_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Website Redesign"
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Client or Team (optional)
            </label>
            <input
              type="text"
              maxLength={SCHEMA_LIMITS.CLIENT_NAME_MAX}
              value={client}
              onChange={(e) => setClient(e.target.value)}
              placeholder="Internal or client name"
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
              Color marker
            </label>
            <div className="flex items-center gap-2.5">
              {SWATCH_COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  aria-label={`Select color ${swatch}`}
                  className={`w-7 h-7 rounded-md transition-transform ${
                    color === swatch ? 'ring-2 ring-offset-2 ring-blue-600 dark:ring-offset-slate-900 scale-105' : ''
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 items-center">
            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 cursor-pointer pt-4">
              <input
                type="checkbox"
                checked={billable}
                onChange={(e) => setBillable(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600"
              />
              <span>Billable default</span>
            </label>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Hourly rate ($)
              </label>
              <input
                type="number"
                min={0}
                max={SCHEMA_LIMITS.HOURLY_RATE_MAX}
                value={hourlyRate}
                onChange={(e) => setHourlyRate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60"
            >
              {saving ? 'Saving...' : project ? 'Save Project' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// --- Google Calendar Event Modal (Create / Edit / Delete -> Routed through ConfirmDialog!) ---
interface CalendarEventModalProps {
  open: boolean;
  event: CalendarEventItem | null;
  initialTask?: Task | null;
  calendars: CalendarListItem[];
  people: Person[];
  defaultCalendarId: string;
  initialDateKey?: string;
  onClose: () => void;
  onAddPersonClick: () => void;
  onRequestSave: (payload: {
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
  }) => void;
  onRequestDelete?: (event: CalendarEventItem) => void;
}

export function CalendarEventModal({
  open,
  event,
  initialTask,
  calendars,
  people,
  defaultCalendarId,
  initialDateKey,
  onClose,
  onAddPersonClick,
  onRequestSave,
  onRequestDelete,
}: CalendarEventModalProps) {
  const [calendarId, setCalendarId] = useState(defaultCalendarId || 'primary');
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [startLocal, setStartLocal] = useState('');
  const [endLocal, setEndLocal] = useState('');
  const [attendees, setAttendees] = useState<CalendarAttendee[]>([]);
  const [newEmail, setNewEmail] = useState('');

  useEffect(() => {
    if (!open) return;
    setNewEmail('');
    if (event) {
      setCalendarId(event.calendarId || defaultCalendarId || 'primary');
      setSummary(event.summary || '');
      setDescription(event.description || '');
      setLocation(event.location || '');
      const sIso =
        event.start.dateTime ||
        (event.start.date ? `${event.start.date}T09:00:00+08:00` : new Date().toISOString());
      const eIso =
        event.end.dateTime ||
        (event.end.date ? `${event.end.date}T10:00:00+08:00` : new Date().toISOString());
      setStartLocal(toLocalDateTimeInput(sIso));
      setEndLocal(toLocalDateTimeInput(eIso));
      setAttendees(event.attendees || []);
    } else if (initialTask) {
      setCalendarId(initialTask.calendarId || defaultCalendarId || 'primary');
      setSummary(initialTask.title);
      setDescription(initialTask.notes || 'Scheduled task focus block from Cadence.');
      setLocation('');
      const dateStr = initialTask.dueDate || initialDateKey || toLocalDateKey(new Date());
      const estMins =
        initialTask.estimatedMinutes && initialTask.estimatedMinutes > 0
          ? initialTask.estimatedMinutes
          : 60;
      const startIso = initialTask.scheduledStart || `${dateStr}T10:00:00+08:00`;
      const startDt = new Date(startIso);
      const endIso =
        initialTask.scheduledEnd || new Date(startDt.getTime() + estMins * 60 * 1000).toISOString();
      setStartLocal(toLocalDateTimeInput(startDt.toISOString()));
      setEndLocal(toLocalDateTimeInput(endIso));
      const assignedPerson = initialTask.assigneeId
        ? people.find((p) => p.id === initialTask.assigneeId)
        : undefined;
      setAttendees(
        assignedPerson?.email
          ? [{ email: assignedPerson.email, displayName: assignedPerson.name }]
          : []
      );
    } else {
      setCalendarId(defaultCalendarId || 'primary');
      setSummary('');
      setDescription('');
      setLocation('');
      const dateStr = initialDateKey || toLocalDateKey(new Date());
      const startDt = new Date(`${dateStr}T10:00:00+08:00`);
      const endDt = new Date(startDt.getTime() + 60 * 60 * 1000);
      setStartLocal(toLocalDateTimeInput(startDt.toISOString()));
      setEndLocal(toLocalDateTimeInput(endDt.toISOString()));
      setAttendees([]);
    }
  }, [open, event, initialTask, people, defaultCalendarId, initialDateKey]);

  if (!open) return null;

  const togglePersonAttendee = (person: Person) => {
    if (!person.email) return;
    const exists = attendees.some(
      (a) => a.email.toLowerCase() === person.email?.toLowerCase()
    );
    if (exists) {
      setAttendees((prev) =>
        prev.filter((a) => a.email.toLowerCase() !== person.email?.toLowerCase())
      );
    } else {
      setAttendees((prev) => [
        ...prev,
        { email: person.email!, displayName: person.name },
      ]);
    }
  };

  const handleAddEmail = () => {
    const clean = newEmail.trim();
    if (!clean || !clean.includes('@')) return;
    if (!attendees.some((a) => a.email.toLowerCase() === clean.toLowerCase())) {
      setAttendees((prev) => [...prev, { email: clean }]);
    }
    setNewEmail('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const startIso = phtDateTimeInputToIso(startLocal);
    const endIso = phtDateTimeInputToIso(endLocal);
    if (!summary.trim() || !startIso || !endIso || new Date(endIso) <= new Date(startIso)) {
      return;
    }
    onRequestSave({
      mode: event ? 'update' : 'create',
      calendarId,
      eventId: event?.id,
      summary: summary.trim(),
      description: description.trim(),
      location: location.trim(),
      startIso,
      endIso,
      attendees,
      linkedTask: initialTask,
    });
    onClose();
  };

  const peopleWithEmails = people.filter((p) => Boolean(p.email));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
            {event
              ? 'Edit Google Calendar Event'
              : initialTask
                ? 'Schedule Task on Google Calendar'
                : 'New Google Calendar Event'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Event title
            </label>
            <input
              type="text"
              required
              autoFocus
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Focus block or meeting title"
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          {!event && calendars.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Target calendar
              </label>
              <select
                value={calendarId}
                onChange={(e) => setCalendarId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              >
                {calendars.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.summary} {c.primary ? '(Primary)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Start (PHT)
              </label>
              <input
                type="datetime-local"
                required
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                End (PHT)
              </label>
              <input
                type="datetime-local"
                required
                value={endLocal}
                onChange={(e) => setEndLocal(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* People / Attendees */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Invite People / Guests
              </label>
              <button
                type="button"
                onClick={onAddPersonClick}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                <UserPlus className="w-3 h-3" />
                Add new person
              </button>
            </div>

            {peopleWithEmails.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {peopleWithEmails.map((p) => {
                  const invited = attendees.some(
                    (a) => a.email.toLowerCase() === p.email?.toLowerCase()
                  );
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => togglePersonAttendee(p)}
                      className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                        invited
                          ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300 font-medium'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddEmail();
                  }
                }}
                placeholder="Add guest email address..."
                className="flex-1 px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleAddEmail}
                className="h-8 px-3 inline-flex items-center gap-1 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-700 dark:text-slate-200"
              >
                <Plus className="w-3 h-3" />
                Add
              </button>
            </div>

            {attendees.length > 0 && (
              <div className="space-y-1 pt-1">
                {attendees.map((a) => (
                  <div
                    key={a.email}
                    className="flex items-center justify-between text-xs px-2.5 py-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md"
                  >
                    <span className="truncate text-slate-700 dark:text-slate-200">
                      {a.displayName ? `${a.displayName} (${a.email})` : a.email}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttendees((prev) => prev.filter((item) => item.email !== a.email))
                      }
                      aria-label={`Remove ${a.email}`}
                      className="text-slate-400 hover:text-red-600 p-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Location (optional)
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Video link or room"
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            {event && onRequestDelete ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestDelete(event);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete Event
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
              >
                {event ? 'Review Update' : 'Review & Schedule'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
