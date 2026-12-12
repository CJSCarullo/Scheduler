import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { formatPhtClock } from '../lib/timeFormat';

interface LivePhtClockProps {
  compact?: boolean;
}

export function LivePhtClock({ compact = false }: LivePhtClockProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const { time, dateLabel } = formatPhtClock(now);

  if (compact) {
    return (
      <div
        className="inline-flex items-center gap-2 px-3 py-1.5 cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg"
        title={`Philippine Time (Asia/Manila) · ${dateLabel}`}
      >
        <Clock className="w-3.5 h-3.5 cadence-neon-text shrink-0" />
        <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100 cadence-neon-text whitespace-nowrap">
          {time}
        </span>
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
          PHT
        </span>
      </div>
    );
  }

  return (
    <div className="p-3.5 cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Philippine Time (PHT)
        </span>
        <Clock className="w-3.5 h-3.5 cadence-neon-text shrink-0" />
      </div>
      <p className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-slate-100 cadence-neon-text">
        {time}
      </p>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">{dateLabel}</p>
    </div>
  );
}
