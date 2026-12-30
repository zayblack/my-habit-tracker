import { afterEach, describe, expect, it } from 'vitest';
import {
  BI_MONTHLY_TARGET,
  FREQUENCY_SHORT_LABELS,
  MWF_DAYS,
  TTHS_DAYS,
  getMonthCompletionCount,
  getMonthKey,
  getNextScheduledDay,
  getNextScheduledDayAfter,
  getPeriodCompletionCount,
  getPeriodStartMs,
  getPeriodTarget,
  getQuestStreak,
  getRestDayMessage,
  getScheduledWeekdays,
  getStreakUnit,
  isPeriodComplete,
  isScheduledOn,
} from '../schedule';
import { setDayStartHour } from '../dates';
import type { QuestFrequency } from '../../types';

/** Local-time timestamp for the given date/time (month is 1-based for readability). */
function ts(year: number, month: number, day: number, hour = 12, minute = 0): number {
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
}

describe('schedule helpers', () => {
  afterEach(() => {
    setDayStartHour(0);
  });

  it('maps weekly schedules to the expected weekdays', () => {
    expect(getScheduledWeekdays('MWF')).toEqual(MWF_DAYS);
    expect(getScheduledWeekdays('TTHS')).toEqual(TTHS_DAYS);
    expect(getScheduledWeekdays('Daily')).toBeNull();
    expect(getScheduledWeekdays('Weekly')).toBeNull();
    expect(getScheduledWeekdays('BiMonthly')).toBeNull();
  });

  it('checks MWF and TTHS scheduled days while every-day cadences are always due', () => {
    // June 2026: 15 Mon, 16 Tue, 17 Wed, 18 Thu, 19 Fri, 20 Sat, 21 Sun
    expect(isScheduledOn('MWF', ts(2026, 6, 15))).toBe(true);
    expect(isScheduledOn('MWF', ts(2026, 6, 16))).toBe(false);
    expect(isScheduledOn('MWF', ts(2026, 6, 17))).toBe(true);
    expect(isScheduledOn('MWF', ts(2026, 6, 19))).toBe(true);
    expect(isScheduledOn('MWF', ts(2026, 6, 20))).toBe(false);

    expect(isScheduledOn('TTHS', ts(2026, 6, 16))).toBe(true);
    expect(isScheduledOn('TTHS', ts(2026, 6, 18))).toBe(true);
    expect(isScheduledOn('TTHS', ts(2026, 6, 20))).toBe(true);
    expect(isScheduledOn('TTHS', ts(2026, 6, 15))).toBe(false);
    expect(isScheduledOn('TTHS', ts(2026, 6, 21))).toBe(false);

    for (const frequency of ['Daily', 'Weekly', 'BiMonthly'] as QuestFrequency[]) {
      expect(isScheduledOn(frequency, ts(2026, 6, 15))).toBe(true);
      expect(isScheduledOn(frequency, ts(2026, 6, 21))).toBe(true);
    }
  });

  it('computes next scheduled days and rest-day messages', () => {
    expect(getNextScheduledDay('MWF', ts(2026, 6, 16)).getDate()).toBe(17); // Tue -> Wed
    expect(getNextScheduledDayAfter('MWF', ts(2026, 6, 16)).getDate()).toBe(17);
    expect(getNextScheduledDayAfter('MWF', ts(2026, 6, 15)).getDate()).toBe(17); // Mon -> next Wed
    expect(getNextScheduledDayAfter('TTHS', ts(2026, 6, 20)).getDate()).toBe(23); // Sat -> Tue
    expect(getNextScheduledDayAfter('MWF', ts(2026, 6, 20)).getDate()).toBe(22); // Sat -> Mon

    expect(getRestDayMessage('MWF', ts(2026, 6, 16))).toBe('Rest day • Next: Wed');
    expect(getRestDayMessage('TTHS', ts(2026, 6, 21))).toBe('Rest day • Next: Tue');
  });

  it('honors the configurable day rollover for weekdays and logical months', () => {
    setDayStartHour(4);
    // Monday 02:00 is still logical Sunday, so MWF is resting and July 1 belongs to June.
    expect(isScheduledOn('MWF', ts(2026, 6, 15, 2))).toBe(false);
    expect(isScheduledOn('MWF', ts(2026, 6, 15, 4, 1))).toBe(true);
    expect(getMonthKey(ts(2026, 7, 1, 2))).toBe('2026-06');
    expect(getMonthKey(ts(2026, 7, 1, 4, 1))).toBe('2026-07');
    expect(getRestDayMessage('MWF', ts(2026, 6, 15, 2))).toBe('Rest day • Next: Mon');
  });

  it('computes period starts, targets and completion counts for each cadence', () => {
    const now = ts(2026, 6, 17); // Wednesday
    expect(getPeriodStartMs('Daily', now)).toBe(ts(2026, 6, 17, 0));
    expect(getPeriodStartMs('MWF', now)).toBe(ts(2026, 6, 17, 0));
    expect(getPeriodStartMs('TTHS', now)).toBe(ts(2026, 6, 17, 0));
    expect(getPeriodStartMs('Weekly', now)).toBe(ts(2026, 6, 15, 0));
    expect(getPeriodStartMs('BiMonthly', now)).toBe(ts(2026, 6, 1, 0));

    expect(getPeriodTarget('BiMonthly')).toBe(BI_MONTHLY_TARGET);
    expect(getPeriodTarget('Daily')).toBe(1);
    expect(getPeriodTarget('MWF')).toBe(1);
    expect(getPeriodTarget('Weekly')).toBe(1);

    const biMonthlyDates = [
      ts(2026, 5, 30), // previous month
      ts(2026, 6, 2),
      ts(2026, 6, 17),
      ts(2026, 7, 1), // next month
    ];
    expect(getMonthCompletionCount(biMonthlyDates, now)).toBe(2);
    expect(getPeriodCompletionCount('BiMonthly', biMonthlyDates, now)).toBe(2);
    expect(isPeriodComplete('BiMonthly', biMonthlyDates, now)).toBe(true);
    expect(isPeriodComplete('BiMonthly', [ts(2026, 6, 2)], now)).toBe(false);

    const weeklyDates = [ts(2026, 6, 14), ts(2026, 6, 15)];
    expect(getPeriodCompletionCount('Weekly', weeklyDates, now)).toBe(1);
    expect(isPeriodComplete('Weekly', weeklyDates, now)).toBe(true);

    const dailyDates = [ts(2026, 6, 16), ts(2026, 6, 17)];
    expect(getPeriodCompletionCount('Daily', dailyDates, now)).toBe(1);
    expect(isPeriodComplete('Daily', dailyDates, now)).toBe(true);
    expect(isPeriodComplete('Daily', [ts(2026, 6, 16)], now)).toBe(false);
  });

  it('counts BiMonthly completions in the logical month when day rollover is configured', () => {
    setDayStartHour(4);
    const dates = [ts(2026, 7, 1, 2), ts(2026, 7, 1, 4, 1), ts(2026, 7, 1, 5)];
    expect(getMonthCompletionCount(dates, ts(2026, 7, 1, 2))).toBe(1); // still logical June 30
    expect(getMonthCompletionCount(dates, ts(2026, 7, 1, 4, 1))).toBe(2); // logical July 1
    expect(getMonthCompletionCount(dates, ts(2026, 7, 1, 5))).toBe(2);
  });

  it('builds MWF and TTHS streaks from consecutive scheduled occurrences only', () => {
    const mwf = [ts(2026, 6, 15), ts(2026, 6, 17), ts(2026, 6, 19)]; // Mon, Wed, Fri
    expect(getQuestStreak('MWF', mwf, ts(2026, 6, 19))).toEqual({ current: 3, longest: 3 });
    // Off-day after the last session keeps the streak alive.
    expect(getQuestStreak('MWF', mwf, ts(2026, 6, 20))).toEqual({ current: 3, longest: 3 });
    // Before Monday's session is done, Friday keeps the streak alive.
    expect(getQuestStreak('MWF', mwf, ts(2026, 6, 22, 9))).toEqual({ current: 3, longest: 3 });
    // Missing Monday breaks the current streak once Tuesday starts.
    expect(getQuestStreak('MWF', mwf, ts(2026, 6, 23))).toEqual({ current: 0, longest: 3 });
    // Completing after a missed session restarts at 1 but keeps the longest run.
    expect(
      getQuestStreak('MWF', [...mwf, ts(2026, 6, 24)], ts(2026, 6, 24)),
    ).toEqual({ current: 1, longest: 3 });
    // Multiple completions on the same scheduled day only count once.
    expect(
      getQuestStreak('MWF', [ts(2026, 6, 15, 8), ts(2026, 6, 15, 20)], ts(2026, 6, 15)),
    ).toEqual({ current: 1, longest: 1 });
    // Off-day completions imported from an old schedule do not create a session.
    expect(getQuestStreak('MWF', [ts(2026, 6, 16)], ts(2026, 6, 16))).toEqual({
      current: 0,
      longest: 0,
    });

    const tths = [ts(2026, 6, 16), ts(2026, 6, 18), ts(2026, 6, 20)]; // Tue, Thu, Sat
    expect(getQuestStreak('TTHS', tths, ts(2026, 6, 21))).toEqual({ current: 3, longest: 3 });
  });

  it('keeps scheduled streaks intact across a DST transition', () => {
    // US DST ends Sunday 2026-11-01; Fri Oct 30 -> Mon Nov 2 -> Wed Nov 4 are consecutive sessions.
    const dates = [ts(2026, 10, 30), ts(2026, 11, 2), ts(2026, 11, 4)];
    expect(getQuestStreak('MWF', dates, ts(2026, 11, 4))).toEqual({ current: 3, longest: 3 });
  });

  it('tracks BiMonthly streaks as consecutive months that reached the 2-completion target', () => {
    const juneMet = [ts(2026, 6, 5), ts(2026, 6, 20)];
    expect(getQuestStreak('BiMonthly', [ts(2026, 6, 5)], ts(2026, 6, 20))).toEqual({
      current: 0,
      longest: 0,
    });
    expect(getQuestStreak('BiMonthly', juneMet, ts(2026, 6, 20))).toEqual({
      current: 1,
      longest: 1,
    });
    // July is still in progress: one completion doesn't break June's active streak.
    expect(getQuestStreak('BiMonthly', [...juneMet, ts(2026, 7, 2)], ts(2026, 7, 10))).toEqual({
      current: 1,
      longest: 1,
    });
    const twoMonths = [...juneMet, ts(2026, 7, 2), ts(2026, 7, 20)];
    expect(getQuestStreak('BiMonthly', twoMonths, ts(2026, 7, 25))).toEqual({
      current: 2,
      longest: 2,
    });
    // August is pending: July's chain still counts as current.
    expect(getQuestStreak('BiMonthly', twoMonths, ts(2026, 8, 10))).toEqual({
      current: 2,
      longest: 2,
    });
    // Missing August breaks the streak once September starts.
    expect(getQuestStreak('BiMonthly', twoMonths, ts(2026, 9, 1))).toEqual({
      current: 0,
      longest: 2,
    });
  });

  it('tracks BiMonthly streaks across year boundaries', () => {
    const dates = [ts(2026, 12, 5), ts(2026, 12, 20), ts(2027, 1, 3), ts(2027, 1, 20)];
    expect(getQuestStreak('BiMonthly', dates, ts(2027, 1, 25))).toEqual({
      current: 2,
      longest: 2,
    });
  });

  it('uses existing daily and weekly streak rules for Daily and Weekly quests', () => {
    const dailyDates = [ts(2026, 6, 15), ts(2026, 6, 16), ts(2026, 6, 17)];
    expect(getQuestStreak('Daily', dailyDates, ts(2026, 6, 18))).toEqual({
      current: 3,
      longest: 3,
    });
    expect(getQuestStreak('Daily', dailyDates, ts(2026, 6, 19))).toEqual({
      current: 0,
      longest: 3,
    });

    const weeklyDates = [ts(2026, 6, 8), ts(2026, 6, 15)];
    expect(getQuestStreak('Weekly', weeklyDates, ts(2026, 6, 21))).toEqual({
      current: 2,
      longest: 2,
    });
    expect(getQuestStreak('Weekly', weeklyDates, ts(2026, 6, 29))).toEqual({
      current: 0,
      longest: 2,
    });
  });

  it('provides schedule-aware labels and streak units', () => {
    expect(FREQUENCY_SHORT_LABELS).toEqual({
      Daily: 'DAILY',
      MWF: 'MWF',
      TTHS: 'TTHS',
      Weekly: 'WEEKLY',
      BiMonthly: '2X MONTH',
    });
    expect(getStreakUnit('Daily', 1)).toBe('day');
    expect(getStreakUnit('Daily', 3)).toBe('days');
    expect(getStreakUnit('MWF', 1)).toBe('session');
    expect(getStreakUnit('MWF', 2)).toBe('sessions');
    expect(getStreakUnit('TTHS', 3)).toBe('sessions');
    expect(getStreakUnit('Weekly', 2)).toBe('weeks');
    expect(getStreakUnit('BiMonthly', 2)).toBe('months');
  });
});
