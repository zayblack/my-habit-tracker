/**
 * Local hour (0-23) at which a new in-game day begins. 0 means midnight.
 * Configurable so night owls can roll quests over at e.g. 4 AM instead of midnight.
 */
let dayStartHour = 0;

/** Sets the day rollover hour (clamped to 0-23). Callers should refresh the reactive clock. */
export function setDayStartHour(hour: number): void {
  dayStartHour = Number.isFinite(hour) ? Math.max(0, Math.min(23, Math.floor(hour))) : 0;
}

export function getDayStartHour(): number {
  return dayStartHour;
}

/** Start of the logical day containing `date` (honours the configured day rollover hour). */
export function startOfDay(date: Date = new Date()): Date {
  const d = new Date(date);
  const cutoff = new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate(),
    dayStartHour,
    0,
    0,
    0,
  );
  // Times before today's rollover hour still belong to the previous logical day
  if (d.getTime() < cutoff.getTime()) {
    cutoff.setDate(cutoff.getDate() - 1);
  }
  return cutoff;
}

/** Last millisecond of the logical day containing `date`. */
export function endOfDay(date: Date = new Date()): Date {
  // Adding a calendar day preserves the local rollover hour across DST changes
  return new Date(addDays(startOfDay(date), 1).getTime() - 1);
}

export function startOfWeek(date: Date = new Date()): Date {
  // Determine the logical day first so early-morning hours before rollover count as the prior day
  const start = startOfDay(date);
  const day = start.getDay(); // 0 = Sunday
  const diff = day === 0 ? -6 : 1 - day; // Monday as start
  start.setDate(start.getDate() + diff);
  return start;
}

export function endOfWeek(date: Date = new Date()): Date {
  return new Date(addDays(startOfWeek(date), 7).getTime() - 1);
}

export function isToday(date: Date): boolean {
  const today = startOfDay();
  const check = startOfDay(date);
  return today.getTime() === check.getTime();
}

export function isThisWeek(date: Date): boolean {
  const weekStart = startOfWeek();
  const weekEnd = endOfWeek();
  const check = new Date(date);
  return check >= weekStart && check <= weekEnd;
}

export function startOfMonth(date: Date = new Date()): Date {
  const d = startOfDay(date);
  d.setDate(1);
  return d;
}

export function endOfMonth(date: Date = new Date()): Date {
  const next = startOfMonth(date);
  next.setMonth(next.getMonth() + 1);
  return new Date(next.getTime() - 1);
}

export function startOfYear(date: Date = new Date()): Date {
  const d = startOfDay(date);
  d.setMonth(0, 1);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Logical day key (YYYY-MM-DD) using the configured day rollover. Year-aware so years never collide. */
export function formatDayKey(value: number | Date): string {
  const d = startOfDay(value instanceof Date ? value : new Date(value));
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

export function isSameMonth(date1: Date, date2: Date): boolean {
  return date1.getMonth() === date2.getMonth() && date1.getFullYear() === date2.getFullYear();
}

export function daysBetween(date1: Date, date2: Date): number {
  return Math.abs(dayDiff(date2.getTime(), date1.getTime()));
}

/**
 * Calendar-day distance between two timestamps (positive when `later` is after `earlier`).
 * Uses rounded day math so DST transitions (23h / 25h days) still count as one day.
 */
export function dayDiff(later: number, earlier: number): number {
  const a = startOfDay(new Date(later)).getTime();
  const b = startOfDay(new Date(earlier)).getTime();
  return Math.round((a - b) / 86400000);
}

/** Week distance between two timestamps based on Monday week starts. */
export function weekDiff(later: number, earlier: number): number {
  const a = startOfWeek(new Date(later)).getTime();
  const b = startOfWeek(new Date(earlier)).getTime();
  return Math.round((a - b) / 604800000);
}

function uniqueSortedDays(completionDates: number[]): number[] {
  const days = completionDates.map((d) => startOfDay(new Date(d)).getTime());
  return [...new Set(days)].sort((a, b) => b - a); // Most recent first
}

function uniqueSortedWeeks(completionDates: number[]): number[] {
  const weeks = completionDates.map((d) => startOfWeek(new Date(d)).getTime());
  return [...new Set(weeks)].sort((a, b) => b - a);
}

export function getStreak(completionDates: number[], now: number = Date.now()): { current: number; longest: number } {
  if (completionDates.length === 0) return { current: 0, longest: 0 };

  const days = uniqueSortedDays(completionDates);
  const nowDate = new Date(now);
  const today = startOfDay(nowDate).getTime();
  const yesterday = addDays(startOfDay(nowDate), -1).getTime();

  let longest = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    if (dayDiff(days[i - 1], days[i]) === 1) {
      run++;
    } else {
      longest = Math.max(longest, run);
      run = 1;
    }
  }
  longest = Math.max(longest, run);

  // Current streak only counts if the most recent completion is today or yesterday
  let current = 0;
  if (days[0] === today || days[0] === yesterday) {
    current = 1;
    for (let i = 1; i < days.length; i++) {
      if (dayDiff(days[i - 1], days[i]) === 1) current++;
      else break;
    }
  }

  return { current, longest };
}

/** Weekly equivalent of getStreak: consecutive calendar weeks (Mon–Sun). */
export function getWeekStreak(completionDates: number[], now: number = Date.now()): { current: number; longest: number } {
  if (completionDates.length === 0) return { current: 0, longest: 0 };

  const weeks = uniqueSortedWeeks(completionDates);
  const nowDate = new Date(now);
  const thisWeek = startOfWeek(nowDate).getTime();
  const lastWeek = startOfWeek(addDays(startOfWeek(nowDate), -7)).getTime();

  let longest = 1;
  let run = 1;
  for (let i = 1; i < weeks.length; i++) {
    if (weekDiff(weeks[i - 1], weeks[i]) === 1) {
      run++;
    } else {
      longest = Math.max(longest, run);
      run = 1;
    }
  }
  longest = Math.max(longest, run);

  let current = 0;
  if (weeks[0] === thisWeek || weeks[0] === lastWeek) {
    current = 1;
    for (let i = 1; i < weeks.length; i++) {
      if (weekDiff(weeks[i - 1], weeks[i]) === 1) current++;
      else break;
    }
  }

  return { current, longest };
}

export function getCompletionsThisWeek(completionDates: number[]): number {
  const weekStart = startOfWeek().getTime();
  const weekEnd = endOfWeek().getTime();
  return completionDates.filter(d => d >= weekStart && d <= weekEnd).length;
}

export function getCompletionsToday(completionDates: number[]): number {
  const todayStart = startOfDay().getTime();
  const todayEnd = endOfDay().getTime();
  return completionDates.filter(d => d >= todayStart && d <= todayEnd).length;
}

export function formatTimeAgo(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  
  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  if (minutes > 0) return `${minutes}m ago`;
  return 'Just now';
}

export function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}