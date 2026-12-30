import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addDays,
  dayDiff,
  daysBetween,
  endOfDay,
  endOfMonth,
  endOfWeek,
  formatDayKey,
  formatTimeAgo,
  generateId,
  getCompletionsThisWeek,
  getCompletionsToday,
  getDayStartHour,
  getStreak,
  getWeekStreak,
  isSameMonth,
  isThisWeek,
  isToday,
  setDayStartHour,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
  weekDiff,
} from '../dates';

/** Local-time timestamp for the given date/time (month is 1-based for readability). */
function ts(year: number, month: number, day: number, hour = 12, minute = 0): number {
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
}

describe('date helpers', () => {
  it('startOfDay / endOfDay clamp to the local day boundaries', () => {
    const date = new Date(2026, 5, 15, 14, 37, 12, 345);
    const start = startOfDay(date);
    const end = endOfDay(date);

    expect(start.getHours()).toBe(0);
    expect(start.getMinutes()).toBe(0);
    expect(start.getSeconds()).toBe(0);
    expect(start.getMilliseconds()).toBe(0);
    expect(start.getDate()).toBe(15);

    expect(end.getHours()).toBe(23);
    expect(end.getMinutes()).toBe(59);
    expect(end.getSeconds()).toBe(59);
    expect(end.getMilliseconds()).toBe(999);
    expect(end.getDate()).toBe(15);
    expect(end.getTime() - start.getTime()).toBe(86_399_999);
  });

  it('does not mutate the input date', () => {
    const original = new Date(2026, 5, 15, 14, 37);
    const copy = original.getTime();
    startOfDay(original);
    endOfDay(original);
    startOfWeek(original);
    startOfMonth(original);
    addDays(original, 5);
    expect(original.getTime()).toBe(copy);
  });

  it('startOfWeek uses Monday as the first day of the week', () => {
    // 2026-06-15 is a Monday
    expect(startOfWeek(new Date(2026, 5, 15, 12)).getDate()).toBe(15);
    expect(startOfWeek(new Date(2026, 5, 15, 12)).getHours()).toBe(0);
    // Wednesday 2026-06-17 -> Monday 2026-06-15
    expect(startOfWeek(new Date(2026, 5, 17, 23, 59)).getDate()).toBe(15);
    // Sunday 2026-06-21 -> Monday 2026-06-15
    expect(startOfWeek(new Date(2026, 5, 21, 1)).getDate()).toBe(15);
    // Monday 2026-06-22 -> itself
    expect(startOfWeek(new Date(2026, 5, 22, 9)).getDate()).toBe(22);
    // Sunday belonging to the previous month -> Monday 2026-05-25
    const sunday = startOfWeek(new Date(2026, 4, 31, 12));
    expect(sunday.getMonth()).toBe(4);
    expect(sunday.getDate()).toBe(25);
  });

  it('endOfWeek is the Sunday 23:59:59.999 of the same week', () => {
    const end = endOfWeek(new Date(2026, 5, 17, 8));
    expect(end.getDay()).toBe(0);
    expect(end.getDate()).toBe(21);
    expect(end.getHours()).toBe(23);
    expect(end.getMinutes()).toBe(59);
    expect(end.getSeconds()).toBe(59);
    expect(end.getMilliseconds()).toBe(999);
  });

  it('startOfMonth / endOfMonth handle month lengths including leap years', () => {
    const start = startOfMonth(new Date(2026, 5, 17, 8));
    expect(start.getDate()).toBe(1);
    expect(start.getHours()).toBe(0);

    const juneEnd = endOfMonth(new Date(2026, 5, 17, 8));
    expect(juneEnd.getMonth()).toBe(5);
    expect(juneEnd.getDate()).toBe(30);
    expect(juneEnd.getHours()).toBe(23);

    const leapFebEnd = endOfMonth(new Date(2028, 1, 10));
    expect(leapFebEnd.getMonth()).toBe(1);
    expect(leapFebEnd.getDate()).toBe(29);

    const nonLeapFebEnd = endOfMonth(new Date(2026, 1, 10));
    expect(nonLeapFebEnd.getDate()).toBe(28);

    // December rolls over correctly
    const decEnd = endOfMonth(new Date(2026, 11, 5));
    expect(decEnd.getFullYear()).toBe(2026);
    expect(decEnd.getMonth()).toBe(11);
    expect(decEnd.getDate()).toBe(31);
  });

  it('addDays crosses month and year boundaries', () => {
    expect(addDays(new Date(2026, 5, 30, 12), 1).getMonth()).toBe(6);
    expect(addDays(new Date(2026, 5, 30, 12), 1).getDate()).toBe(1);
    expect(addDays(new Date(2026, 11, 31, 12), 1).getFullYear()).toBe(2027);
    expect(addDays(new Date(2026, 0, 1, 12), -1).getFullYear()).toBe(2025);
  });

  it('isSameMonth compares month and year', () => {
    expect(isSameMonth(new Date(2026, 5, 1), new Date(2026, 5, 30))).toBe(true);
    expect(isSameMonth(new Date(2026, 5, 30), new Date(2026, 6, 1))).toBe(false);
    expect(isSameMonth(new Date(2026, 5, 15), new Date(2025, 5, 15))).toBe(false);
  });

  it('daysBetween returns the absolute whole-day distance', () => {
    expect(daysBetween(new Date(2026, 5, 15, 1), new Date(2026, 5, 15, 23))).toBe(0);
    expect(daysBetween(new Date(2026, 5, 15, 23), new Date(2026, 5, 16, 1))).toBe(1);
    expect(daysBetween(new Date(2026, 5, 16, 1), new Date(2026, 5, 15, 23))).toBe(1);
    expect(daysBetween(new Date(2026, 5, 1), new Date(2026, 5, 30))).toBe(29);
  });

  it('dayDiff is signed and rounds across DST transitions', () => {
    expect(dayDiff(ts(2026, 6, 16), ts(2026, 6, 15))).toBe(1);
    expect(dayDiff(ts(2026, 6, 15), ts(2026, 6, 16))).toBe(-1);
    expect(dayDiff(ts(2026, 6, 15, 23), ts(2026, 6, 15, 1))).toBe(0);
  });

  it('weekDiff counts Monday-based week starts', () => {
    expect(weekDiff(ts(2026, 6, 22), ts(2026, 6, 15))).toBe(1);
    expect(weekDiff(ts(2026, 6, 21), ts(2026, 6, 15))).toBe(0); // Sunday vs Monday same week
    expect(weekDiff(ts(2026, 6, 29), ts(2026, 6, 15))).toBe(2);
    expect(weekDiff(ts(2026, 6, 15), ts(2026, 6, 29))).toBe(-2);
  });
});

describe('getStreak', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Monday 2026-06-15, 12:00 local
    vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns zeroes for an empty history', () => {
    expect(getStreak([])).toEqual({ current: 0, longest: 0 });
  });

  it('counts a completion today as a 1-day current streak', () => {
    expect(getStreak([ts(2026, 6, 15, 9)])).toEqual({ current: 1, longest: 1 });
  });

  it('keeps the current streak alive when the last completion was yesterday', () => {
    expect(getStreak([ts(2026, 6, 14, 9)])).toEqual({ current: 1, longest: 1 });
    expect(getStreak([ts(2026, 6, 15), ts(2026, 6, 14)])).toEqual({ current: 2, longest: 2 });
  });

  it('breaks the current streak once a full day is missed', () => {
    // Completed two days ago only: current is 0, longest is still 1
    expect(getStreak([ts(2026, 6, 13, 9)])).toEqual({ current: 0, longest: 1 });
    // Run of 3 ending two days ago -> current 0, longest 3
    expect(getStreak([ts(2026, 6, 13), ts(2026, 6, 12), ts(2026, 6, 11)])).toEqual({
      current: 0,
      longest: 3,
    });
  });

  it('counts multiple completions on the same day once', () => {
    expect(
      getStreak([ts(2026, 6, 15, 8), ts(2026, 6, 15, 20), ts(2026, 6, 14, 8), ts(2026, 6, 14, 22)]),
    ).toEqual({ current: 2, longest: 2 });
  });

  it('accepts unsorted input', () => {
    expect(
      getStreak([ts(2026, 6, 13), ts(2026, 6, 15), ts(2026, 6, 14)]),
    ).toEqual({ current: 3, longest: 3 });
  });

  it('resets the current run on a gap while preserving the longest historical run', () => {
    // Longest run: Jun 1-5 (5 days). Then a gap, then Jun 14-15 (current 2).
    const dates = [
      ts(2026, 6, 1),
      ts(2026, 6, 2),
      ts(2026, 6, 3),
      ts(2026, 6, 4),
      ts(2026, 6, 5),
      ts(2026, 6, 14),
      ts(2026, 6, 15),
    ];
    expect(getStreak(dates)).toEqual({ current: 2, longest: 5 });
  });

  it('treats a multi-day gap inside the history as a break', () => {
    // Jun 15, Jun 14, (skip Jun 13), Jun 12, Jun 11, Jun 10
    const dates = [
      ts(2026, 6, 15),
      ts(2026, 6, 14),
      ts(2026, 6, 12),
      ts(2026, 6, 11),
      ts(2026, 6, 10),
    ];
    expect(getStreak(dates)).toEqual({ current: 2, longest: 3 });
  });

  it('handles month and year boundaries', () => {
    vi.setSystemTime(new Date(2026, 0, 2, 12, 0, 0)); // Jan 2 2026
    const dates = [
      ts(2026, 1, 2),
      ts(2026, 1, 1),
      ts(2025, 12, 31),
      ts(2025, 12, 30),
    ];
    expect(getStreak(dates)).toEqual({ current: 4, longest: 4 });
  });

  it('counts across the spring-forward DST transition (23-hour day)', () => {
    // America/New_York springs forward on Sunday 2026-03-08
    vi.setSystemTime(new Date(2026, 2, 9, 12, 0, 0)); // Mar 9
    const mar7 = ts(2026, 3, 7, 12);
    const mar8 = ts(2026, 3, 8, 12);
    const mar9 = ts(2026, 3, 9, 12);

    // Sanity check: the transition really makes one day 23 hours long in this TZ
    expect(new Date(2026, 2, 8, 12).getTimezoneOffset()).not.toBe(
      new Date(2026, 2, 7, 12).getTimezoneOffset(),
    );

    expect(dayDiff(mar8, mar7)).toBe(1);
    expect(dayDiff(mar9, mar8)).toBe(1);
    expect(getStreak([mar9, mar8, mar7])).toEqual({ current: 3, longest: 3 });
  });

  it('counts across the fall-back DST transition (25-hour day)', () => {
    // America/New_York falls back on Sunday 2026-11-01
    vi.setSystemTime(new Date(2026, 10, 2, 12, 0, 0)); // Nov 2
    const oct31 = ts(2026, 10, 31, 12);
    const nov1 = ts(2026, 11, 1, 12);
    const nov2 = ts(2026, 11, 2, 12);

    expect(new Date(2026, 10, 1, 12).getTimezoneOffset()).not.toBe(
      new Date(2026, 9, 31, 12).getTimezoneOffset(),
    );

    expect(dayDiff(nov1, oct31)).toBe(1);
    expect(dayDiff(nov2, nov1)).toBe(1);
    expect(getStreak([nov2, nov1, oct31])).toEqual({ current: 3, longest: 3 });
  });
});

describe('getWeekStreak', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Monday 2026-06-15, 12:00 local
    vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns zeroes for an empty history', () => {
    expect(getWeekStreak([])).toEqual({ current: 0, longest: 0 });
  });

  it('counts multiple completions within one week once', () => {
    const dates = [ts(2026, 6, 15), ts(2026, 6, 18), ts(2026, 6, 21)];
    expect(getWeekStreak(dates)).toEqual({ current: 1, longest: 1 });
  });

  it('counts consecutive calendar weeks', () => {
    // this week (Jun 15), last week (Jun 8), and the week before (Jun 1)
    const dates = [ts(2026, 6, 17), ts(2026, 6, 10), ts(2026, 6, 2)];
    expect(getWeekStreak(dates)).toEqual({ current: 3, longest: 3 });
  });

  it('keeps the current streak when last week was completed but this week has not been yet', () => {
    const dates = [ts(2026, 6, 10), ts(2026, 6, 3)];
    expect(getWeekStreak(dates)).toEqual({ current: 2, longest: 2 });
  });

  it('breaks the current streak when the previous week was missed', () => {
    // Two weeks ago only (week of Jun 1)
    const dates = [ts(2026, 6, 3)];
    expect(getWeekStreak(dates)).toEqual({ current: 0, longest: 1 });
  });

  it('tracks longest weekly run separately from current run', () => {
    // 4-week run in April/May, gap, then current + last week
    const dates = [
      ts(2026, 4, 8),
      ts(2026, 4, 15),
      ts(2026, 4, 22),
      ts(2026, 4, 29),
      ts(2026, 6, 10),
      ts(2026, 6, 17),
    ];
    expect(getWeekStreak(dates)).toEqual({ current: 2, longest: 4 });
  });
});

describe('completion counters', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Monday 2026-06-15, 12:00 local
    vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts completions within today', () => {
    const dates = [
      ts(2026, 6, 14, 23, 59),
      ts(2026, 6, 15, 0, 0),
      ts(2026, 6, 15, 12, 0),
      ts(2026, 6, 16, 0, 0),
    ];
    expect(getCompletionsToday(dates)).toBe(2);
  });

  it('counts completions within the Monday-Sunday week', () => {
    const dates = [
      ts(2026, 6, 14, 23, 59), // Sunday of previous week
      ts(2026, 6, 15, 0, 0), // Monday
      ts(2026, 6, 17, 12),
      ts(2026, 6, 21, 23, 59), // Sunday of this week
      ts(2026, 6, 22, 0, 0), // next week
    ];
    expect(getCompletionsThisWeek(dates)).toBe(3);
  });

  it('reports whether a date is today / this week relative to now', () => {
    expect(isToday(new Date(2026, 5, 15, 8))).toBe(true);
    expect(isToday(new Date(2026, 5, 14, 23, 59))).toBe(false);
    expect(isThisWeek(new Date(2026, 5, 15, 0, 0))).toBe(true);
    expect(isThisWeek(new Date(2026, 5, 21, 23, 59, 59, 999))).toBe(true);
    expect(isThisWeek(new Date(2026, 5, 14, 23, 59, 59, 999))).toBe(false);
    expect(isThisWeek(new Date(2026, 5, 22, 0, 0))).toBe(false);
  });
});

describe('formatTimeAgo', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('formats seconds, minutes, hours and days', () => {
    const now = Date.now();
    expect(formatTimeAgo(now - 10_000)).toBe('Just now');
    expect(formatTimeAgo(now - 60_000)).toBe('1m ago');
    expect(formatTimeAgo(now - 59 * 60_000)).toBe('59m ago');
    expect(formatTimeAgo(now - 60 * 60_000)).toBe('1h ago');
    expect(formatTimeAgo(now - 23 * 60 * 60_000)).toBe('23h ago');
    expect(formatTimeAgo(now - 24 * 60 * 60_000)).toBe('1d ago');
    expect(formatTimeAgo(now - 5 * 24 * 60 * 60_000)).toBe('5d ago');
  });
});

describe('formatDayKey / startOfYear', () => {
  it('formats a local YYYY-MM-DD key including the year', () => {
    expect(formatDayKey(new Date(2026, 5, 15, 23, 59))).toBe('2026-06-15');
    expect(formatDayKey(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
    expect(formatDayKey(new Date(2025, 11, 31, 23, 59))).toBe('2025-12-31');
    expect(formatDayKey(new Date(2026, 11, 31, 1))).not.toBe(formatDayKey(new Date(2025, 11, 31, 1)));
    expect(formatDayKey(ts(2026, 6, 15, 0, 0))).toBe('2026-06-15');
  });

  it('startOfYear clamps to January 1st local midnight without mutating input', () => {
    const input = new Date(2026, 5, 15, 12);
    const start = startOfYear(input);
    expect(start.getFullYear()).toBe(2026);
    expect(start.getMonth()).toBe(0);
    expect(start.getDate()).toBe(1);
    expect(start.getHours()).toBe(0);
    expect(input.getMonth()).toBe(5);
  });
});

describe('configurable day rollover', () => {
  afterEach(() => {
    setDayStartHour(0);
    vi.useRealTimers();
  });

  it('defaults to local midnight and clamps invalid hours', () => {
    expect(getDayStartHour()).toBe(0);
    expect(startOfDay(new Date(2026, 5, 15, 12))).toEqual(new Date(2026, 5, 15, 0, 0, 0, 0));

    setDayStartHour(99);
    expect(getDayStartHour()).toBe(23);
    setDayStartHour(-5);
    expect(getDayStartHour()).toBe(0);
    setDayStartHour(Number.NaN);
    expect(getDayStartHour()).toBe(0);
  });

  it('shifts day boundaries and day keys for times before the cutoff', () => {
    setDayStartHour(4);
    const late = new Date(2026, 5, 15, 2, 30);
    expect(startOfDay(late)).toEqual(new Date(2026, 5, 14, 4, 0, 0, 0));
    expect(endOfDay(late)).toEqual(new Date(2026, 5, 15, 3, 59, 59, 999));
    expect(formatDayKey(late)).toBe('2026-06-14');

    const afterCutoff = new Date(2026, 5, 15, 4, 0);
    expect(startOfDay(afterCutoff)).toEqual(new Date(2026, 5, 15, 4, 0, 0, 0));
    expect(endOfDay(afterCutoff)).toEqual(new Date(2026, 5, 16, 3, 59, 59, 999));
    expect(formatDayKey(afterCutoff)).toBe('2026-06-15');
  });

  it('keeps late-night timestamps in the previous logical week, month and year', () => {
    setDayStartHour(4);
    // Monday Jun 15 2026 02:00 belongs to Sunday Jun 14, so its week starts Mon Jun 8
    expect(startOfWeek(new Date(2026, 5, 15, 2))).toEqual(new Date(2026, 5, 8, 4));
    expect(endOfWeek(new Date(2026, 5, 15, 2))).toEqual(new Date(2026, 5, 15, 3, 59, 59, 999));

    // July 1 02:00 still belongs to June
    expect(startOfMonth(new Date(2026, 6, 1, 2))).toEqual(new Date(2026, 5, 1, 4));
    expect(endOfMonth(new Date(2026, 6, 1, 2))).toEqual(new Date(2026, 6, 1, 3, 59, 59, 999));

    // Jan 1 2026 02:00 still belongs to 2025
    expect(startOfYear(new Date(2026, 0, 1, 2))).toEqual(new Date(2025, 0, 1, 4));
    expect(formatDayKey(new Date(2026, 0, 1, 2))).toBe('2025-12-31');
  });

  it('counts early-morning completions toward the previous logical day for streaks', () => {
    setDayStartHour(4);
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 16, 2, 0)); // logical Jun 15, 02:00
    expect(isToday(new Date(2026, 5, 15, 20))).toBe(true);
    expect(getStreak([ts(2026, 6, 15, 20), ts(2026, 6, 14, 20)])).toEqual({ current: 2, longest: 2 });
  });

  it('returns a day key that matches the logical date used by calendar views', () => {
    setDayStartHour(4);
    const monthStart = startOfMonth(new Date(2026, 6, 1, 2)); // logical June
    expect(isSameMonth(monthStart, new Date(2026, 5, 1, 4))).toBe(true);
    expect(formatDayKey(startOfDay(new Date(2026, 5, 15, 4)))).toBe('2026-06-15');
  });
});

describe('generateId', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('generates unique non-empty ids', () => {
    const ids = new Set(Array.from({ length: 200 }, () => generateId()));
    expect(ids.size).toBe(200);
    ids.forEach((id) => {
      expect(id).toMatch(/^\d+-[a-z0-9]+$/);
    });
  });
});
