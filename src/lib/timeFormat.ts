import type { TimeEntry } from '../types/workspace';

export const PHT_TIMEZONE = 'Asia/Manila';

export function formatPhtClock(date: Date = new Date()): {
  time: string;
  dateLabel: string;
  dateKey: string;
} {
  const time = new Intl.DateTimeFormat('en-PH', {
    timeZone: PHT_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(date);

  const dateLabel = new Intl.DateTimeFormat('en-PH', {
    timeZone: PHT_TIMEZONE,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);

  const dateKey = new Intl.DateTimeFormat('en-CA', {
    timeZone: PHT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

  return { time, dateLabel, dateKey };
}

export function formatDurationHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export function formatDurationShort(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  if (hrs > 0) {
    return `${hrs}h ${mins}m`;
  }
  if (mins > 0) {
    return `${mins}m`;
  }
  return `${safe}s`;
}

export function formatHoursDecimal(totalSeconds: number): string {
  return (Math.max(0, totalSeconds) / 3600).toFixed(1);
}

export function toLocalDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: PHT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

export function formatFriendlyDate(dateKey: string): string {
  if (!dateKey) return '';
  const today = toLocalDateKey(new Date());
  const tomorrow = addDaysToDateKey(today, 1);
  if (dateKey === today) return 'Today';
  if (dateKey === tomorrow) return 'Tomorrow';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  }).format(dt);
}

export function formatTimeOfDay(isoString: string): string {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '';
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: PHT_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(dt);
}

export function getDayBoundsIso(dateKey: string): { timeMin: string; timeMax: string } {
  return {
    timeMin: `${dateKey}T00:00:00+08:00`,
    timeMax: `${dateKey}T23:59:59+08:00`,
  };
}

export function getWeekDateKeys(anchorDateKey: string): string[] {
  const [y, m, d] = anchorDateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  const dayOfWeek = dt.getUTCDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(dt);
  monday.setUTCDate(dt.getUTCDate() + mondayOffset);
  return Array.from({ length: 7 }, (_, i) => {
    const cur = new Date(monday);
    cur.setUTCDate(monday.getUTCDate() + i);
    return cur.toISOString().slice(0, 10);
  });
}

export function toLocalDateTimeInput(isoString: string): string {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: PHT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(dt);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  const hh = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}-${get('month')}-${get('day')}T${hh}:${get('minute')}`;
}

export function phtDateTimeInputToIso(localInput: string): string {
  if (!localInput) return '';
  // Treat YYYY-MM-DDTHH:mm as Asia/Manila (+08:00)
  const normalized = localInput.length === 16 ? `${localInput}:00+08:00` : `${localInput}+08:00`;
  const dt = new Date(normalized);
  return Number.isNaN(dt.getTime()) ? new Date(localInput).toISOString() : dt.toISOString();
}

export function isHexColorDark(hex: string): boolean {
  const cleaned = hex.replace('#', '');
  if (cleaned.length !== 6 && cleaned.length !== 3) return false;
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.52;
}

export function exportTimeEntriesCsv(
  entries: TimeEntry[],
  projectMap: Record<string, { name: string; hourlyRate?: number }>,
  taskMap: Record<string, { title: string }>,
  personMap: Record<string, { name: string }> = {}
): void {
  const escape = (val: string | number | boolean) =>
    `"${String(val).replace(/"/g, '""')}"`;

  const headers = [
    'Date (PHT)',
    'Start (PHT)',
    'End (PHT)',
    'Description',
    'Project',
    'Task',
    'Person',
    'Duration (Hours)',
    'Billable',
    'Estimated Amount',
  ];

  const rows = entries.map((entry) => {
    const start = new Date(entry.startTime);
    const project = entry.projectId ? projectMap[entry.projectId] : undefined;
    const task = entry.taskId ? taskMap[entry.taskId] : undefined;
    const person = entry.assigneeId ? personMap[entry.assigneeId] : undefined;
    const hours = entry.durationSeconds / 3600;
    const amount = entry.billable && project?.hourlyRate ? (hours * project.hourlyRate).toFixed(2) : '0.00';

    return [
      escape(toLocalDateKey(start)),
      escape(formatTimeOfDay(entry.startTime)),
      escape(formatTimeOfDay(entry.endTime)),
      escape(entry.description),
      escape(project?.name || 'No Project'),
      escape(task?.title || ''),
      escape(person?.name || ''),
      escape(hours.toFixed(2)),
      escape(entry.billable ? 'Yes' : 'No'),
      escape(amount),
    ].join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `cadence-time-report-${toLocalDateKey(new Date())}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
