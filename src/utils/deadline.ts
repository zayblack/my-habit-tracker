export type DeadlineState = 'normal' | 'soon' | 'overdue';

export interface DeadlineInfo {
  state: DeadlineState;
  label: string;
  msRemaining: number;
}

/** Deadlines within this window use the amber "soon" urgency style. */
export const DEADLINE_SOON_MS = 24 * 60 * 60 * 1000;

function formatSpan(ms: number): string {
  const totalMinutes = Math.floor(ms / 60_000);
  if (totalMinutes < 1) return '<1m';
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

/** Builds the countdown label/state for an optional display-only deadline. */
export function getDeadlineInfo(
  deadline: number | null | undefined,
  now: number = Date.now(),
): DeadlineInfo | null {
  if (deadline == null || !Number.isFinite(deadline)) return null;
  const msRemaining = deadline - now;

  if (msRemaining <= 0) {
    const span = formatSpan(-msRemaining);
    return {
      state: 'overdue',
      label: span === '<1m' ? 'Overdue' : `Overdue by ${span}`,
      msRemaining,
    };
  }

  return {
    state: msRemaining <= DEADLINE_SOON_MS ? 'soon' : 'normal',
    label: `${formatSpan(msRemaining)} left`,
    msRemaining,
  };
}

/** Converts a timestamp into the local `YYYY-MM-DDTHH:mm` format used by datetime-local inputs. */
export function toDeadlineInputValue(deadline?: number | null): string {
  if (deadline == null || !Number.isFinite(deadline)) return '';
  const d = new Date(deadline);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Parses a local datetime-local input value into a timestamp. Returns null when empty/invalid. */
export function parseDeadlineInput(value: string): number | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [, year, month, day, hour, minute] = match.map(Number);
  const date = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute
  ) {
    return null;
  }
  return date.getTime();
}

export function formatDeadlineDateTime(deadline: number): string {
  return new Date(deadline).toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
