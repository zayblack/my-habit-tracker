export function startOfDay(date: Date = new Date()): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfDay(date: Date = new Date()): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function startOfWeek(date: Date = new Date()): Date {
  const d = new Date(date);
  const day = d.getDay(); // 0 = Sunday
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday as start
  d.setDate(diff);
  return startOfDay(d);
}

export function endOfWeek(date: Date = new Date()): Date {
  const d = startOfWeek(date);
  d.setDate(d.getDate() + 6);
  return endOfDay(d);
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
  const d = new Date(date);
  d.setDate(1);
  return startOfDay(d);
}

export function endOfMonth(date: Date = new Date()): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + 1, 0);
  return endOfDay(d);
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function isSameMonth(date1: Date, date2: Date): boolean {
  return date1.getMonth() === date2.getMonth() && date1.getFullYear() === date2.getFullYear();
}

export function daysBetween(date1: Date, date2: Date): number {
  const d1 = startOfDay(date1);
  const d2 = startOfDay(date2);
  const diffTime = Math.abs(d2.getTime() - d1.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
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

export function getStreak(completionDates: number[]): { current: number; longest: number } {
  if (completionDates.length === 0) return { current: 0, longest: 0 };

  const days = uniqueSortedDays(completionDates);
  const today = startOfDay().getTime();
  const yesterday = addDays(startOfDay(), -1).getTime();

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
export function getWeekStreak(completionDates: number[]): { current: number; longest: number } {
  if (completionDates.length === 0) return { current: 0, longest: 0 };

  const weeks = uniqueSortedWeeks(completionDates);
  const thisWeek = startOfWeek().getTime();
  const lastWeek = startOfWeek(addDays(startOfWeek(), -7)).getTime();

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