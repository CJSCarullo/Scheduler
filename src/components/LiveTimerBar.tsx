import { useEffect, useMemo, useRef, useState } from 'react';
import { DollarSign, Hourglass, Play, Plus, Square, Timer, Trash2 } from 'lucide-react';
import { useWorkspaceActions } from '../lib/workspaceContext';
import { formatDurationHMS } from '../lib/timeFormat';
import {
  type ActiveTimer,
  type Person,
  type Project,
  SCHEMA_LIMITS,
  type Task,
  type TimerMode,
} from '../types/workspace';

interface LiveTimerBarProps {
  uid: string;
  activeTimer: ActiveTimer | null;
  projects: Project[];
  tasks: Task[];
  people: Person[];
  defaultPomodoroMinutes: number;
  onOpenManualEntry: () => void;
  onNotify: (msg: string) => void;
}

function playCompletionChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Ignore audio context restrictions
  }
}

export function LiveTimerBar({
  uid,
  activeTimer,
  projects,
  tasks,
  people,
  defaultPomodoroMinutes,
  onOpenManualEntry,
  onNotify,
}: LiveTimerBarProps) {
  const {
    discardActiveTimer,
    startActiveTimer,
    stopAndSaveTimer,
    updateActiveTimerMeta,
  } = useWorkspaceActions();
  const [draftDescription, setDraftDescription] = useState('');
  const [draftProjectId, setDraftProjectId] = useState('');
  const [draftTaskId, setDraftTaskId] = useState('');
  const [draftAssigneeId, setDraftAssigneeId] = useState('');
  const [draftBillable, setDraftBillable] = useState(false);
  const [draftMode, setDraftMode] = useState<TimerMode>('stopwatch');
  const [customMinutes, setCustomMinutes] = useState('15');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const chimedForTimerRef = useRef<number | null>(null);

  const activeProjects = useMemo(() => projects.filter((p) => !p.archived), [projects]);
  const openTasks = useMemo(() => tasks.filter((t) => t.status !== 'done'), [tasks]);

  useEffect(() => {
    if (activeTimer) {
      setDraftDescription(activeTimer.description);
      setDraftProjectId(activeTimer.projectId || '');
      setDraftTaskId(activeTimer.taskId || '');
      setDraftAssigneeId(activeTimer.assigneeId || '');
      setDraftBillable(activeTimer.billable);
      setDraftMode(activeTimer.mode);
      if (activeTimer.mode === 'countdown' && activeTimer.targetMinutes > 0) {
        setCustomMinutes(String(activeTimer.targetMinutes));
      }
    }
  }, [activeTimer]);

  useEffect(() => {
    if (!activeTimer) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTimer]);

  const elapsedSeconds = activeTimer
    ? Math.max(0, Math.floor((nowMs - activeTimer.startedAtMs) / 1000))
    : 0;

  const targetMinutesValue =
    draftMode === 'pomodoro'
      ? defaultPomodoroMinutes
      : draftMode === 'countdown'
        ? Math.min(240, Math.max(1, Number(customMinutes) || 15))
        : 0;

  const displaySeconds = useMemo(() => {
    if (!activeTimer) {
      return targetMinutesValue * 60;
    }
    if ((activeTimer.mode === 'pomodoro' || activeTimer.mode === 'countdown') && activeTimer.targetMinutes > 0) {
      return Math.max(0, activeTimer.targetMinutes * 60 - elapsedSeconds);
    }
    return elapsedSeconds;
  }, [activeTimer, targetMinutesValue, elapsedSeconds]);

  const countdownCompleted = Boolean(
    activeTimer &&
      (activeTimer.mode === 'pomodoro' || activeTimer.mode === 'countdown') &&
      activeTimer.targetMinutes > 0 &&
      elapsedSeconds >= activeTimer.targetMinutes * 60
  );

  useEffect(() => {
    if (
      countdownCompleted &&
      activeTimer &&
      chimedForTimerRef.current !== activeTimer.startedAtMs
    ) {
      chimedForTimerRef.current = activeTimer.startedAtMs;
      playCompletionChime();
      onNotify(`Timer finished: "${activeTimer.description}"`);
    }
  }, [countdownCompleted, activeTimer, onNotify]);

  const pushMetaUpdate = async (overrides: {
    description?: string;
    projectId?: string;
    taskId?: string;
    assigneeId?: string;
    billable?: boolean;
  }) => {
    if (!activeTimer) return;
    await updateActiveTimerMeta(uid, {
      description: overrides.description ?? (draftDescription || activeTimer.description),
      projectId: overrides.projectId ?? draftProjectId,
      taskId: overrides.taskId ?? draftTaskId,
      assigneeId: overrides.assigneeId ?? draftAssigneeId,
      billable: overrides.billable ?? draftBillable,
      mode: activeTimer.mode,
      targetMinutes: activeTimer.targetMinutes,
    });
  };

  const handleTaskSelect = async (taskId: string) => {
    setDraftTaskId(taskId);
    const chosenTask = tasks.find((t) => t.id === taskId);
    let nextProjectId = draftProjectId;
    let nextAssigneeId = draftAssigneeId;
    let nextBillable = draftBillable;
    let nextDesc = draftDescription;

    if (chosenTask) {
      if (!nextDesc.trim() || (activeTimer && nextDesc === activeTimer.description)) {
        nextDesc = chosenTask.title.slice(0, SCHEMA_LIMITS.ENTRY_DESC_MAX);
        setDraftDescription(nextDesc);
      }
      if (chosenTask.projectId) {
        nextProjectId = chosenTask.projectId;
        setDraftProjectId(nextProjectId);
        const proj = projects.find((p) => p.id === nextProjectId);
        if (proj) {
          nextBillable = proj.billable;
          setDraftBillable(nextBillable);
        }
      }
      if (chosenTask.assigneeId) {
        nextAssigneeId = chosenTask.assigneeId;
        setDraftAssigneeId(nextAssigneeId);
      }
    }

    await pushMetaUpdate({
      description: nextDesc || 'Focused work',
      projectId: nextProjectId,
      taskId,
      assigneeId: nextAssigneeId,
      billable: nextBillable,
    });
  };

  const handleProjectSelect = async (projectId: string) => {
    setDraftProjectId(projectId);
    const proj = projects.find((p) => p.id === projectId);
    const nextBillable = proj ? proj.billable : draftBillable;
    if (proj) setDraftBillable(proj.billable);

    await pushMetaUpdate({ projectId, billable: nextBillable });
  };

  const handlePersonSelect = async (assigneeId: string) => {
    setDraftAssigneeId(assigneeId);
    await pushMetaUpdate({ assigneeId });
  };

  const handleStart = async () => {
    setBusy(true);
    try {
      const desc =
        draftDescription.trim() ||
        tasks.find((t) => t.id === draftTaskId)?.title ||
        'Focused work';
      await startActiveTimer(uid, {
        description: desc,
        projectId: draftProjectId,
        taskId: draftTaskId,
        assigneeId: draftAssigneeId,
        billable: draftBillable,
        mode: draftMode,
        targetMinutes: targetMinutesValue,
      });
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to start timer.');
    } finally {
      setBusy(false);
    }
  };

  const handleStop = async () => {
    if (!activeTimer) return;
    setBusy(true);
    try {
      await stopAndSaveTimer(uid, activeTimer, draftDescription);
      setDraftDescription('');
      setDraftTaskId('');
      onNotify('Time entry saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save time entry.');
    } finally {
      setBusy(false);
    }
  };

  const handleDiscard = async () => {
    if (!activeTimer) return;
    setBusy(true);
    try {
      await discardActiveTimer(uid);
      setDraftDescription('');
      onNotify('Active timer discarded.');
    } finally {
      setBusy(false);
    }
  };

  const handleDescriptionBlur = async () => {
    if (!activeTimer) return;
    const trimmed = draftDescription.trim();
    if (trimmed && trimmed !== activeTimer.description) {
      await pushMetaUpdate({ description: trimmed });
    }
  };

  const handleToggleBillable = async () => {
    const next = !draftBillable;
    setDraftBillable(next);
    await pushMetaUpdate({ billable: next });
  };

  return (
    <section
      aria-label="Live time tracker"
      className="cadence-surface border-b border-slate-200/80 dark:border-slate-700/80 px-4 sm:px-6 py-3"
    >
      <div className="flex flex-col xl:flex-row xl:items-center gap-3">
        <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
          <input
            type="text"
            value={draftDescription}
            maxLength={SCHEMA_LIMITS.ENTRY_DESC_MAX}
            onChange={(e) => setDraftDescription(e.target.value)}
            onBlur={() => void handleDescriptionBlur()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !activeTimer && !busy) {
                void handleStart();
              }
            }}
            placeholder="What are you working on?"
            className="flex-1 min-w-0 px-3 py-2 text-sm cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
          />

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <select
              aria-label="Select task"
              value={draftTaskId}
              onChange={(e) => void handleTaskSelect(e.target.value)}
              className="h-9 max-w-[155px] px-2.5 text-xs cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-700 dark:text-slate-200"
            >
              <option value="">No task</option>
              {openTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>

            <select
              aria-label="Select project"
              value={draftProjectId}
              onChange={(e) => void handleProjectSelect(e.target.value)}
              className="h-9 max-w-[140px] px-2.5 text-xs cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-700 dark:text-slate-200"
            >
              <option value="">No project</option>
              {activeProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Select person"
              value={draftAssigneeId}
              onChange={(e) => void handlePersonSelect(e.target.value)}
              className="h-9 max-w-[135px] px-2.5 text-xs cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-700 dark:text-slate-200"
            >
              <option value="">No person</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 flex-wrap">
          {!activeTimer && (
            <div className="flex items-center gap-1.5">
              <div className="flex items-center p-0.5 cadence-surface-subtle rounded-lg">
                <button
                  type="button"
                  onClick={() => setDraftMode('stopwatch')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    draftMode === 'stopwatch'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Stopwatch
                </button>
                <button
                  type="button"
                  onClick={() => setDraftMode('pomodoro')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    draftMode === 'pomodoro'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Timer className="w-3 h-3" />
                  {defaultPomodoroMinutes}m
                </button>
                <button
                  type="button"
                  onClick={() => setDraftMode('countdown')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    draftMode === 'countdown'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Hourglass className="w-3 h-3" />
                  Timer
                </button>
              </div>

              {draftMode === 'countdown' && (
                <div className="inline-flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    max={240}
                    aria-label="Countdown minutes"
                    value={customMinutes}
                    onChange={(e) => setCustomMinutes(e.target.value)}
                    className="w-14 h-8 px-2 text-xs font-mono tabular-nums cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                  <span className="text-xs text-slate-500 dark:text-slate-400">min</span>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleToggleBillable()}
            title={draftBillable ? 'Billable time' : 'Non-billable time'}
            aria-pressed={draftBillable}
            className={`h-9 px-2.5 inline-flex items-center gap-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              draftBillable
                ? 'bg-emerald-50/90 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : 'cadence-surface-subtle border-slate-200/80 dark:border-slate-700/80 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" />
            <span>Billable</span>
          </button>

          <div className="flex items-center gap-2 px-3 h-9 cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg">
            {activeTimer && (
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  countdownCompleted ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                title={countdownCompleted ? 'Timer finished' : 'Timer running'}
              />
            )}
            <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100 cadence-neon-text">
              {formatDurationHMS(displaySeconds)}
            </span>
          </div>

          {activeTimer ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleStop()}
                disabled={busy}
                className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop & Save
              </button>
              <button
                type="button"
                onClick={() => void handleDiscard()}
                disabled={busy}
                title="Discard active timer"
                aria-label="Discard active timer"
                className="h-9 w-9 inline-flex items-center justify-center text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 border border-slate-200/80 dark:border-slate-700/80 rounded-lg transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleStart()}
                disabled={busy}
                className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Start
              </button>
              <button
                type="button"
                onClick={onOpenManualEntry}
                title="Log manual time entry"
                className="h-9 px-3 inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Log Time
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
