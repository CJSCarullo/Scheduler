import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Edit2,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import { linkOwnerPassword } from '../lib/firebase';
import * as firestoreService from '../lib/firestoreService';
import { useWorkspaceActions } from '../lib/workspaceContext';
import { formatDurationShort } from '../lib/timeFormat';
import {
  type CalendarListItem,
  type ConfirmRequest,
  type EmployeeLink,
  type Person,
  type Project,
  SCHEMA_LIMITS,
  type Task,
  type TimeEntry,
  type UserSettings,
} from '../types/workspace';
import { AppearanceControlsPanel, type AppearanceState } from './BackgroundPicker';

interface ProjectsViewProps {
  uid: string;
  projects: Project[];
  people: Person[];
  tasks: Task[];
  timeEntries: TimeEntry[];
  settings: UserSettings;
  calendars: CalendarListItem[];
  employees: EmployeeLink[];
  isEmployee: boolean;
  appearance: AppearanceState;
  onAppearanceChange: (patch: Partial<AppearanceState>) => void;
  onWorkspaceNameChange: (name: string) => void;
  onNewProject: () => void;
  onEditProject: (project: Project) => void;
  onNewPerson: () => void;
  onEditPerson: (person: Person) => void;
  onRequestConfirm: (req: ConfirmRequest) => void;
  onNotify: (msg: string) => void;
}

export function ProjectsView({
  uid,
  projects,
  people,
  tasks,
  timeEntries,
  settings,
  calendars,
  employees,
  isEmployee,
  appearance,
  onAppearanceChange,
  onWorkspaceNameChange,
  onNewProject,
  onEditProject,
  onNewPerson,
  onEditPerson,
  onRequestConfirm,
  onNotify,
}: ProjectsViewProps) {
  const {
    isVisitor,
    deletePerson,
    deleteProject,
    saveUserSettings,
    toggleArchiveProject,
  } = useWorkspaceActions();
  const [workspaceName, setWorkspaceName] = useState(settings.workspaceName || 'Cadence');
  const [dailyGoal, setDailyGoal] = useState(String(settings.dailyGoalHours));
  const [workdayStart, setWorkdayStart] = useState(String(settings.workdayStartHour));
  const [workdayEnd, setWorkdayEnd] = useState(String(settings.workdayEndHour));
  const [pomodoroMins, setPomodoroMins] = useState(String(settings.pomodoroMinutes));
  const [shortBreakMins, setShortBreakMins] = useState(String(settings.shortBreakMinutes));
  const [defaultCalId, setDefaultCalId] = useState(settings.defaultCalendarId);
  const [savingSettings, setSavingSettings] = useState(false);

  // Owner-only Employee Login creator state
  const [empFormOpen, setEmpFormOpen] = useState(false);
  const [empName, setEmpName] = useState('');
  const [empUsername, setEmpUsername] = useState('');
  const [empContactEmail, setEmpContactEmail] = useState('');
  const [empRole, setEmpRole] = useState('Team Member');
  const [empPassword, setEmpPassword] = useState('');
  const [showEmpPass, setShowEmpPass] = useState(false);
  const [empLoginByEmail, setEmpLoginByEmail] = useState(false);
  const [creatingEmployee, setCreatingEmployee] = useState(false);

  // Optional Owner Password Linking
  const [ownerPassOpen, setOwnerPassOpen] = useState(false);
  const [ownerPassValue, setOwnerPassValue] = useState('');
  const [linkingOwnerPass, setLinkingOwnerPass] = useState(false);

  const handleLinkOwnerPass = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkingOwnerPass(true);
    try {
      await linkOwnerPassword(ownerPassValue);
      setOwnerPassValue('');
      setOwnerPassOpen(false);
      onNotify('Owner email password linked! You can now also log in using your email and password.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to link owner password.');
    } finally {
      setLinkingOwnerPass(false);
    }
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVisitor || isEmployee) {
      onNotify('Only the workspace owner can create employee logins.');
      return;
    }
    if (!empName.trim()) {
      onNotify('Enter the employee full name.');
      return;
    }
    if (empLoginByEmail && !empContactEmail.includes('@')) {
      onNotify('Enter a valid employee email address.');
      return;
    }
    setCreatingEmployee(true);
    try {
      const normalizedUsername =
        empUsername.trim().toLowerCase() ||
        empName
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 24);
      const created = await firestoreService.createEmployeeLogin(uid, {
        displayName: empName.trim(),
        username: normalizedUsername,
        password: empPassword,
        role: empRole.trim() || 'Employee',
        contactEmail: empContactEmail.trim(),
        loginWithEmailOnly: empLoginByEmail,
      });
      onNotify(
        `Employee login ready! Share login "${empLoginByEmail ? created.authAlias : created.username}" with ${created.displayName}.`
      );
      setEmpName('');
      setEmpUsername('');
      setEmpContactEmail('');
      setEmpRole('Team Member');
      setEmpPassword('');
      setEmpFormOpen(false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to create employee login.');
    } finally {
      setCreatingEmployee(false);
    }
  };

  const handleToggleEmployee = async (emp: EmployeeLink) => {
    try {
      await firestoreService.setEmployeeActive(emp, !emp.active);
      onNotify(emp.active ? `${emp.displayName} paused.` : `${emp.displayName} reactivated.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update employee status.');
    }
  };

  const handleDeleteEmployee = (emp: EmployeeLink) => {
    onRequestConfirm({
      title: 'Remove Employee Login',
      description: `Revoke "${emp.displayName}" (${emp.username}) access to this workspace?`,
      confirmLabel: 'Remove Access',
      destructive: true,
      onConfirm: async () => {
        await firestoreService.deleteEmployeeLogin(emp);
        onNotify('Employee workspace access removed.');
      },
    });
  };

  useEffect(() => {
    setWorkspaceName(settings.workspaceName || 'Cadence');
    setDailyGoal(String(settings.dailyGoalHours));
    setWorkdayStart(String(settings.workdayStartHour));
    setWorkdayEnd(String(settings.workdayEndHour));
    setPomodoroMins(String(settings.pomodoroMinutes));
    setShortBreakMins(String(settings.shortBreakMinutes));
    setDefaultCalId(settings.defaultCalendarId);
  }, [settings]);

  const projectMetrics = useMemo(() => {
    const metrics: Record<string, { taskCount: number; trackedSec: number }> = {};
    for (const p of projects) metrics[p.id] = { taskCount: 0, trackedSec: 0 };
    for (const t of tasks) {
      if (t.projectId && metrics[t.projectId]) {
        metrics[t.projectId].taskCount += 1;
      }
    }
    for (const e of timeEntries) {
      if (e.projectId && metrics[e.projectId]) {
        metrics[e.projectId].trackedSec += e.durationSeconds;
      }
    }
    return metrics;
  }, [projects, tasks, timeEntries]);

  const personMetrics = useMemo(() => {
    const metrics: Record<string, { taskCount: number; trackedSec: number }> = {};
    for (const p of people) metrics[p.id] = { taskCount: 0, trackedSec: 0 };
    for (const t of tasks) {
      if (t.assigneeId && metrics[t.assigneeId]) {
        metrics[t.assigneeId].taskCount += 1;
      }
    }
    for (const e of timeEntries) {
      if (e.assigneeId && metrics[e.assigneeId]) {
        metrics[e.assigneeId].trackedSec += e.durationSeconds;
      }
    }
    return metrics;
  }, [people, tasks, timeEntries]);

  const handleDeleteProject = (proj: Project) => {
    if (isVisitor) {
      onNotify('Visitor mode can add & explore only. Log in to delete projects.');
      return;
    }
    onRequestConfirm({
      title: 'Delete Project',
      description: `Permanently delete project "${proj.name}"? Existing tasks and time entries will remain unlinked.`,
      confirmLabel: 'Delete Project',
      destructive: true,
      onConfirm: async () => {
        await deleteProject(proj.id);
        onNotify('Project deleted.');
      },
    });
  };

  const handleDeletePerson = (person: Person) => {
    if (isVisitor) {
      onNotify('Visitor mode can add & explore only. Log in to remove people.');
      return;
    }
    onRequestConfirm({
      title: 'Remove Person',
      description: `Remove "${person.name}" from your workspace people list?`,
      confirmLabel: 'Remove Person',
      destructive: true,
      onConfirm: async () => {
        await deletePerson(person.id);
        onNotify('Person removed.');
      },
    });
  };

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVisitor) {
      onNotify('Visitor mode can add & explore only. Log in to save workspace settings.');
      return;
    }
    setSavingSettings(true);
    try {
      const cleanName = workspaceName.trim().slice(0, SCHEMA_LIMITS.WORKSPACE_NAME_MAX) || 'Cadence';
      const startH = Math.min(23, Math.max(0, Number(workdayStart) || 9));
      const endH = Math.min(24, Math.max(startH + 1, Number(workdayEnd) || 18));
      onWorkspaceNameChange(cleanName);
      await saveUserSettings(uid, {
        workspaceName: cleanName,
        dailyGoalHours: Math.min(24, Math.max(1, Number(dailyGoal) || 6)),
        workdayStartHour: startH,
        workdayEndHour: endH,
        pomodoroMinutes: Math.min(120, Math.max(5, Number(pomodoroMins) || 25)),
        shortBreakMinutes: Math.min(60, Math.max(1, Number(shortBreakMins) || 5)),
        defaultCalendarId: defaultCalId || 'primary',
      });
      onNotify('Workspace preferences saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-6">
        {/* Owner-Created Employee Logins */}
        {!isVisitor && !isEmployee && (
          <div className="cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#22c55e] dark:text-[#39ff14]" />
                  <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100 cadence-neon-text">
                    Employee Logins
                  </h2>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Create private staff logins so employees can sign in with password and edit this workspace
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOwnerPassOpen((prev) => !prev)}
                  className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 hover:border-blue-500/50 rounded-lg whitespace-nowrap transition-colors"
                >
                  <span>{ownerPassOpen ? 'Hide Owner Password' : 'Set Owner Password'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEmpFormOpen((prev) => !prev)}
                  className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-950 bg-[#39ff14] hover:bg-[#32e612] rounded-lg whitespace-nowrap transition-colors"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{empFormOpen ? 'Close Form' : 'Create Employee Login'}</span>
                </button>
              </div>
            </div>

            {ownerPassOpen && (
              <form
                onSubmit={(e) => void handleLinkOwnerPass(e)}
                className="px-5 py-3.5 border-b border-slate-200/70 dark:border-slate-800/80 cadence-surface-subtle flex flex-wrap items-center gap-2.5"
              >
                <input
                  type="password"
                  required
                  minLength={6}
                  value={ownerPassValue}
                  onChange={(e) => setOwnerPassValue(e.target.value)}
                  placeholder="New password for your owner email (min 6 chars)"
                  className="flex-1 min-w-[220px] px-3 py-2 text-xs cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={linkingOwnerPass}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60"
                >
                  {linkingOwnerPass ? 'Saving...' : 'Save Owner Password'}
                </button>
              </form>
            )}

            {empFormOpen && (
              <form
                onSubmit={(e) => void handleCreateEmployee(e)}
                className="p-5 border-b border-slate-200/70 dark:border-slate-800/80 cadence-surface-subtle space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Employee Full Name
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.PERSON_NAME_MAX}
                      value={empName}
                      onChange={(e) => setEmpName(e.target.value)}
                      placeholder="e.g. Maria Santos"
                      className="w-full px-3 py-2 text-sm cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Role / Title
                    </label>
                    <input
                      type="text"
                      maxLength={SCHEMA_LIMITS.PERSON_ROLE_MAX}
                      value={empRole}
                      onChange={(e) => setEmpRole(e.target.value)}
                      placeholder="e.g. Operations"
                      className="w-full px-3 py-2 text-sm cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Login Username (lowercase, no spaces)
                    </label>
                    <input
                      type="text"
                      required={!empLoginByEmail}
                      maxLength={SCHEMA_LIMITS.USERNAME_MAX}
                      value={empUsername}
                      onChange={(e) => setEmpUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                      placeholder="e.g. maria_santos"
                      className="w-full px-3 py-2 text-sm font-mono cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Email {empLoginByEmail ? '(Required for email sign-in)' : '(Optional)'}
                    </label>
                    <input
                      type="email"
                      required={empLoginByEmail}
                      maxLength={SCHEMA_LIMITS.PERSON_EMAIL_MAX}
                      value={empContactEmail}
                      onChange={(e) => setEmpContactEmail(e.target.value)}
                      placeholder="maria@company.com"
                      className="w-full px-3 py-2 text-sm cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Password (min 6 characters)
                    </label>
                    <div className="relative">
                      <input
                        type={showEmpPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={empPassword}
                        onChange={(e) => setEmpPassword(e.target.value)}
                        placeholder="Set employee password"
                        className="w-full pl-3 pr-9 py-2 text-sm cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => setShowEmpPass((prev) => !prev)}
                        aria-label={showEmpPass ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        {showEmpPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 pb-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={empLoginByEmail}
                      onChange={(e) => setEmpLoginByEmail(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span>Sign in with email address instead of username</span>
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEmpFormOpen(false)}
                    className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingEmployee}
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60"
                  >
                    {creatingEmployee ? 'Creating Account...' : 'Save Employee Login'}
                  </button>
                </div>
              </form>
            )}

            {employees.length === 0 ? (
              <div className="px-5 py-6 text-xs text-slate-500 dark:text-slate-400">
                No employee password logins created yet. Public sign-up is disabled; only accounts you create here can log into your workspace.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/70 dark:border-slate-700/70 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pl-5 pr-3">Employee</th>
                      <th className="py-2.5 px-3">Sign-In ID</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/80">
                    {employees.map((emp) => {
                      const signInId = emp.authAlias.endsWith('@staff.cadence.internal')
                        ? emp.username
                        : emp.authAlias;
                      return (
                        <tr key={emp.id} className="hover:bg-slate-100/50 dark:hover:bg-slate-800/40">
                          <td className="py-3 pl-5 pr-3">
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                              {emp.displayName}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {emp.role}
                            </p>
                          </td>
                          <td className="py-3 px-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                            {signInId}
                          </td>
                          <td className="py-3 px-3 text-xs font-medium">
                            <span
                              className={
                                emp.active
                                  ? 'text-emerald-600 dark:text-[#39ff14]'
                                  : 'text-amber-600 dark:text-amber-400'
                              }
                            >
                              {emp.active ? 'Active' : 'Paused'}
                            </span>
                          </td>
                          <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void handleToggleEmployee(emp)}
                                title={emp.active ? 'Pause employee login' : 'Reactivate employee login'}
                                className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                              >
                                {emp.active ? (
                                  <UserMinus className="w-3.5 h-3.5" />
                                ) : (
                                  <UserCheck className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteEmployee(emp)}
                                title="Remove employee login"
                                className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400"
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
        )}

        {/* People & Collaborators */}
        <div className="cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100 cadence-neon-text">
                People &amp; Collaborators
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Assign people to tasks, log time, or invite them to Google Calendar events
              </p>
            </div>
            <button
              type="button"
              onClick={onNewPerson}
              className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Add Person
            </button>
          </div>

          {people.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                No people added yet
              </p>
              <button
                type="button"
                onClick={onNewPerson}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add First Person
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/70 dark:border-slate-700/70 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 pl-5 pr-3">Name</th>
                    <th className="py-3 px-3">Email</th>
                    <th className="py-3 px-3 text-right">Tasks</th>
                    <th className="py-3 px-3 text-right">Logged</th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/80">
                  {people.map((person) => {
                    const m = personMetrics[person.id] || { taskCount: 0, trackedSec: 0 };
                    return (
                      <tr key={person.id} className="hover:bg-slate-100/50 dark:hover:bg-slate-800/40">
                        <td className="py-3 pl-5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-6 h-6 rounded-md text-white text-xs font-semibold flex items-center justify-center shrink-0"
                              style={{ backgroundColor: person.color }}
                            >
                              {person.name.charAt(0).toUpperCase()}
                            </span>
                            <div>
                              <button
                                type="button"
                                onClick={() => {
                                  if (isVisitor) {
                                    onNotify('Visitor mode can add & explore only. Log in to edit people.');
                                    return;
                                  }
                                  onEditPerson(person);
                                }}
                                className="text-sm font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-cyan-400"
                              >
                                {person.name}
                              </button>
                              {person.role && (
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {person.role}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300">
                          {person.email || '—'}
                        </td>

                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                          {m.taskCount}
                        </td>

                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {formatDurationShort(m.trackedSec)}
                        </td>

                        <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (isVisitor) {
                                  onNotify('Visitor mode can add & explore only. Log in to edit people.');
                                  return;
                                }
                                onEditPerson(person);
                              }}
                              title={isVisitor ? 'Log in to edit person' : 'Edit person'}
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
                              onClick={() => handleDeletePerson(person)}
                              title={isVisitor ? 'Log in to remove person' : 'Remove person'}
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

        {/* Projects List */}
        <div className="cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100 cadence-neon-text">
                Projects
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Organize tasks, billable rates, and tracked focus hours
              </p>
            </div>
            <button
              type="button"
              onClick={onNewProject}
              className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Project
            </button>
          </div>

          {projects.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                No projects created yet
              </p>
              <button
                type="button"
                onClick={onNewProject}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                Create First Project
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/70 dark:border-slate-700/70 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 pl-5 pr-3">Project</th>
                    <th className="py-3 px-3">Billing</th>
                    <th className="py-3 px-3 text-right">Tasks</th>
                    <th className="py-3 px-3 text-right">Logged</th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/80">
                  {projects.map((proj) => {
                    const m = projectMetrics[proj.id] || { taskCount: 0, trackedSec: 0 };
                    return (
                      <tr
                        key={proj.id}
                        className={`hover:bg-slate-100/50 dark:hover:bg-slate-800/40 ${
                          proj.archived ? 'opacity-60' : ''
                        }`}
                      >
                        <td className="py-3.5 pl-5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: proj.color }}
                            />
                            <div>
                              <button
                                type="button"
                                onClick={() => {
                                  if (isVisitor) {
                                    onNotify('Visitor mode can add & explore only. Log in to edit projects.');
                                    return;
                                  }
                                  onEditProject(proj);
                                }}
                                className="text-sm font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-cyan-400"
                              >
                                {proj.name}
                                {proj.archived ? ' (Archived)' : ''}
                              </button>
                              {proj.client && (
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {proj.client}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums whitespace-nowrap">
                          {proj.billable ? `$${(proj.hourlyRate || 0).toFixed(0)}/h` : 'Non-billable'}
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                          {m.taskCount}
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {formatDurationShort(m.trackedSec)}
                        </td>

                        <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (isVisitor) {
                                  onNotify('Visitor mode can add & explore only. Log in to edit projects.');
                                  return;
                                }
                                onEditProject(proj);
                              }}
                              title={isVisitor ? 'Log in to edit project' : 'Edit project'}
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
                              onClick={() => void toggleArchiveProject(proj.id, !proj.archived)}
                              title={isVisitor ? 'Log in to archive project' : proj.archived ? 'Unarchive project' : 'Archive project'}
                              className={`p-1.5 rounded-md ${
                                isVisitor
                                  ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                                  : 'text-slate-500 hover:text-amber-600 dark:text-slate-400'
                              }`}
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProject(proj)}
                              title={isVisitor ? 'Log in to delete project' : 'Delete project'}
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

      {/* Right: Workspace Preferences & Appearance Studio */}
      <div className="lg:col-span-5 space-y-6">
        <div className="cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-5 space-y-5">
          <div className="pb-3 border-b border-slate-200/70 dark:border-slate-800/80">
            <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100 cadence-neon-text">
              Workspace Appearance
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Japanese digital-rain backdrop, light/dark mode, color wheel, transparency, fonts, and neon
            </p>
          </div>

          <AppearanceControlsPanel value={appearance} onChange={onAppearanceChange} />
        </div>

        <div className="cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-5 space-y-5">
          <div className="pb-3 border-b border-slate-200/70 dark:border-slate-800/80">
            <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100 cadence-neon-text">
              Goals &amp; Schedule Settings
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Customize workspace title, timer durations, and PHT workday defaults
            </p>
          </div>

          <form onSubmit={handleSavePrefs} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Workspace Title
              </label>
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.WORKSPACE_NAME_MAX}
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                className="w-full px-3 py-2 text-sm cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Daily goal (h)
                </label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={dailyGoal}
                  onChange={(e) => setDailyGoal(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Start (PHT hr)
                </label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={workdayStart}
                  onChange={(e) => setWorkdayStart(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  End (PHT hr)
                </label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={workdayEnd}
                  onChange={(e) => setWorkdayEnd(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Focus sprint (min)
                </label>
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={pomodoroMins}
                  onChange={(e) => setPomodoroMins(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Short break (min)
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={shortBreakMins}
                  onChange={(e) => setShortBreakMins(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {calendars.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Default Google Calendar
                </label>
                <select
                  value={defaultCalId}
                  onChange={(e) => setDefaultCalId(e.target.value)}
                  className="w-full px-3 py-2 text-sm cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100"
                >
                  {calendars.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.summary} {c.primary ? '(Primary)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={savingSettings}
              className="w-full py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-60"
            >
              {savingSettings ? 'Saving...' : 'Save Preferences'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
