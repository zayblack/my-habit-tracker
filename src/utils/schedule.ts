import type { QuestFrequency } from '../types';
import { addDays, formatDayKey, getStreak, getWeekStreak, startOfDay, startOfMonth, startOfWeek } from './dates';

/** Scheduled weekdays use JavaScript's Date#getDay convention (0 = Sunday). */
export const MWF_DAYS: readonly number[] = [1, 3, 5];
export const TTHS_DAYS: readonly number[] = [2, 4, 6];
export const BI_MONTHLY_TARGET = 2;
export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export interface FrequencyOption {
  value: QuestFrequency;
  label: string;
  hint: string;
}

export const QUEST_FREQUENCY_OPTIONS: readonly FrequencyOption[] = [
  { value: 'Daily', label: 'DAILY', hint: 'Every day' },
  { value: 'MWF', label: 'MWF', hint: 'Mon / Wed / Fri' },
  { value: 'TTHS', label: 'TTHS', hint: 'Tue / Thu / Sat' },
  { value: 'Weekly', label: 'WEEKLY', hint: 'Once a week' },
  { value: 'BiMonthly', label: '2X MONTH', hint: 'Twice a month' },
];

export const FREQUENCY_SHORT_LABELS: Record<QuestFrequency, string> = {
  Daily: 'DAILY',
  MWF: 'MWF',
  TTHS: 'TTHS',
  Weekly: 'WEEKLY',
  BiMonthly: '2X MONTH',
};

export const FREQUENCY_LABELS: Record<QuestFrequency, string> = {
  Daily: 'Daily',
  MWF: 'Mon / Wed / Fri',
  TTHS: 'Tue / Thu / Sat',
  Weekly: 'Weekly',
  BiMonthly: 'Twice a Month',
};

export function getScheduledWeekdays(frequency: QuestFrequency): readonly number[] | null {
  if (frequency === 'MWF') return MWF_DAYS;
  if (frequency === 'TTHS') return TTHS_DAYS;
  return null;
}

function toDate(value: number | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

/** Whether a quest is due on the logical day containing `value` (ignores completion quota). */
export function isScheduledOn(
  frequency: QuestFrequency,
  value: number | Date = new Date(),
): boolean {
  const days = getScheduledWeekdays(frequency);
  if (!days) return true;
  return days.includes(startOfDay(toDate(value)).getDay());
}

function nextScheduledDateAfter(date: Date, days: readonly number[]): Date {
  for (let offset = 1; offset <= 7; offset++) {
    const candidate = addDays(date, offset);
    if (days.includes(candidate.getDay())) return candidate;
  }
  return addDays(date, 7); // Unreachable for non-empty day sets
}

function previousScheduledDateBefore(date: Date, days: readonly number[]): Date {
  for (let offset = 1; offset <= 7; offset++) {
    const candidate = addDays(date, -offset);
    if (days.includes(candidate.getDay())) return candidate;
  }
  return addDays(date, -7);
}

/** First scheduled day on or after the logical day containing `value`. */
export function getNextScheduledDay(
  frequency: QuestFrequency,
  value: number | Date = new Date(),
): Date {
  const start = startOfDay(toDate(value));
  const days = getScheduledWeekdays(frequency);
  if (!days) return start;
  if (days.includes(start.getDay())) return start;
  return nextScheduledDateAfter(start, days);
}

/** First scheduled day strictly after the logical day containing `value`. */
export function getNextScheduledDayAfter(
  frequency: QuestFrequency,
  value: number | Date = new Date(),
): Date {
  const start = startOfDay(toDate(value));
  const days = getScheduledWeekdays(frequency);
  if (!days) return addDays(start, 1);
  return nextScheduledDateAfter(start, days);
}

export function getRestDayMessage(
  frequency: QuestFrequency,
  value: number | Date = new Date(),
): string {
  const next = getNextScheduledDayAfter(frequency, value);
  return `Rest day • Next: ${DAY_NAMES[next.getDay()]}`;
}

/** Logical month key (YYYY-MM) honoring the configured day rollover. */
export function getMonthKey(value: number | Date = new Date()): string {
  return formatDayKey(value).slice(0, 7);
}

export function getMonthCompletionCount(
  completionDates: number[],
  now: number | Date = Date.now(),
): number {
  const key = getMonthKey(now);
  return completionDates.filter(ts => getMonthKey(ts) === key).length;
}

function shiftMonthKey(key: string, delta: number): string {
  const [year, month] = key.split('-').map(Number);
  const d = new Date(year, month - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function monthIndex(key: string): number {
  const [year, month] = key.split('-').map(Number);
  return year * 12 + (month - 1);
}

/** Start of the cadence's current completion period. */
export function getPeriodStartMs(
  frequency: QuestFrequency,
  now: number | Date = Date.now(),
): number {
  const date = toDate(now);
  switch (frequency) {
    case 'Weekly':
      return startOfWeek(date).getTime();
    case 'BiMonthly':
      return startOfMonth(date).getTime();
    default:
      return startOfDay(date).getTime();
  }
}

/** Completions recorded in the cadence's current period. */
export function getPeriodCompletionCount(
  frequency: QuestFrequency,
  completionDates: number[],
  now: number | Date = Date.now(),
): number {
  const nowMs = toDate(now).getTime();
  if (frequency === 'BiMonthly') return getMonthCompletionCount(completionDates, nowMs);
  const start = getPeriodStartMs(frequency, nowMs);
  return completionDates.filter(ts => ts >= start).length;
}

/** Number of completions required in a period: 2 for BiMonthly, 1 for every other cadence. */
export function getPeriodTarget(frequency: QuestFrequency): number {
  return frequency === 'BiMonthly' ? BI_MONTHLY_TARGET : 1;
}

/** Whether the cadence's current period quota is already fulfilled. */
export function isPeriodComplete(
  frequency: QuestFrequency,
  completionDates: number[],
  now: number | Date = Date.now(),
): boolean {
  return getPeriodCompletionCount(frequency, completionDates, now) >= getPeriodTarget(frequency);
}

export interface QuestStreak {
  current: number;
  longest: number;
}

function scheduledStreak(
  completionDates: number[],
  days: readonly number[],
  nowMs: number,
): QuestStreak {
  const nowStart = startOfDay(new Date(nowMs));
  const byKey = new Map<string, number>();

  for (const ts of completionDates) {
    const dayStart = startOfDay(new Date(ts));
    if (!days.includes(dayStart.getDay())) continue;
    byKey.set(formatDayKey(dayStart), dayStart.getTime());
  }

  const dayStarts = [...byKey.values()].sort((a, b) => a - b);
  if (dayStarts.length === 0) return { current: 0, longest: 0 };

  let longest = 1;
  let run = 1;
  for (let i = 1; i < dayStarts.length; i++) {
    const expected = nextScheduledDateAfter(new Date(dayStarts[i - 1]), days).getTime();
    if (expected === dayStarts[i]) {
      run++;
    } else {
      run = 1;
    }
    longest = Math.max(longest, run);
  }

  const todayKey = formatDayKey(nowStart);
  const todayScheduled = days.includes(nowStart.getDay());
  let anchor: Date | null;
  if (todayScheduled) {
    // If today's occurrence isn't done yet, keep the streak alive from the previous scheduled day
    anchor = byKey.has(todayKey)
      ? nowStart
      : previousScheduledDateBefore(nowStart, days);
  } else {
    anchor = previousScheduledDateBefore(nowStart, days);
  }

  if (!anchor || !byKey.has(formatDayKey(anchor))) {
    return { current: 0, longest };
  }

  let current = 0;
  let cursor = anchor;
  while (byKey.has(formatDayKey(cursor))) {
    current++;
    cursor = previousScheduledDateBefore(cursor, days);
  }

  return { current, longest };
}

function biMonthlyStreak(completionDates: number[], nowMs: number): QuestStreak {
  const counts = new Map<string, number>();
  for (const ts of completionDates) {
    const key = getMonthKey(ts);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const met = [...counts.entries()]
    .filter(([, count]) => count >= BI_MONTHLY_TARGET)
    .map(([key]) => key)
    .sort((a, b) => monthIndex(a) - monthIndex(b));

  if (met.length === 0) return { current: 0, longest: 0 };

  let longest = 1;
  let run = 1;
  for (let i = 1; i < met.length; i++) {
    if (monthIndex(met[i]) - monthIndex(met[i - 1]) === 1) {
      run++;
    } else {
      run = 1;
    }
    longest = Math.max(longest, run);
  }

  const metSet = new Set(met);
  const currentKey = getMonthKey(nowMs);
  let anchor: string | null = null;
  if (metSet.has(currentKey)) {
    anchor = currentKey;
  } else {
    const previousKey = shiftMonthKey(currentKey, -1);
    if (metSet.has(previousKey)) anchor = previousKey;
  }

  if (!anchor) return { current: 0, longest };

  let current = 0;
  let key = anchor;
  while (metSet.has(key)) {
    current++;
    key = shiftMonthKey(key, -1);
  }

  return { current, longest };
}

/** Streak counts scheduled occurrences for MWF/TTHS, weeks for Weekly, met months for BiMonthly. */
export function getQuestStreak(
  frequency: QuestFrequency,
  completionDates: number[],
  now: number | Date = Date.now(),
): QuestStreak {
  const nowMs = toDate(now).getTime();
  switch (frequency) {
    case 'Weekly':
      return getWeekStreak(completionDates, nowMs);
    case 'MWF':
      return scheduledStreak(completionDates, MWF_DAYS, nowMs);
    case 'TTHS':
      return scheduledStreak(completionDates, TTHS_DAYS, nowMs);
    case 'BiMonthly':
      return biMonthlyStreak(completionDates, nowMs);
    default:
      return getStreak(completionDates, nowMs);
  }
}

export function getStreakUnit(frequency: QuestFrequency, count: number): string {
  const singular: string =
    frequency === 'Weekly'
      ? 'week'
      : frequency === 'BiMonthly'
        ? 'month'
        : frequency === 'MWF' || frequency === 'TTHS'
          ? 'session'
          : 'day';
  return count === 1 ? singular : `${singular}s`;
}
