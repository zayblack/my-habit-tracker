import { afterEach, describe, expect, it } from 'vitest';
import {
  CHAIN_LENGTHS,
  CHAIN_OPTIONS,
  FULL_CHAIN_BONUS_RATE,
  getChainStagePreview,
  getChainStreak,
  getEffectiveChainLength,
  getFullChainBonus,
  getFullChainDates,
  isChainSupported,
  normalizeChainLength,
} from '../chain';
import { setDayStartHour } from '../dates';

/** Local-time timestamp for the given date/time (month is 1-based for readability). */
function ts(year: number, month: number, day: number, hour = 12, minute = 0): number {
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
}

describe('chain helpers', () => {
  afterEach(() => {
    setDayStartHour(0);
  });

  it('supports chains only on Daily, MWF and TTHS quests', () => {
    expect(isChainSupported('Daily')).toBe(true);
    expect(isChainSupported('MWF')).toBe(true);
    expect(isChainSupported('TTHS')).toBe(true);
    expect(isChainSupported('Weekly')).toBe(false);
    expect(isChainSupported('BiMonthly')).toBe(false);

    expect(CHAIN_LENGTHS).toEqual([2, 3]);
    expect(CHAIN_OPTIONS.map((option) => option.value)).toEqual([null, 2, 3]);
  });

  it('normalizes chain lengths and clears them on unsupported frequencies', () => {
    expect(normalizeChainLength('Daily', 2)).toBe(2);
    expect(normalizeChainLength('MWF', 3)).toBe(3);
    expect(normalizeChainLength('TTHS', 2)).toBe(2);
    expect(normalizeChainLength('Daily', null)).toBeNull();
    expect(normalizeChainLength('Daily', undefined)).toBeNull();
    expect(normalizeChainLength('Daily', 1)).toBeNull();
    expect(normalizeChainLength('Daily', 4)).toBeNull();
    expect(normalizeChainLength('Weekly', 2)).toBeNull();
    expect(normalizeChainLength('BiMonthly', 3)).toBeNull();

    expect(getEffectiveChainLength({ frequency: 'Daily', chainLength: 2 })).toBe(2);
    expect(getEffectiveChainLength({ frequency: 'Weekly', chainLength: 3 })).toBeNull();
    expect(getEffectiveChainLength({ frequency: 'Daily', chainLength: null })).toBeNull();
  });

  it('awards a one-time full-chain bonus of 50% of base XP, floored', () => {
    expect(FULL_CHAIN_BONUS_RATE).toBe(0.5);
    expect(getFullChainBonus(10)).toBe(5);
    expect(getFullChainBonus(25)).toBe(12);
    expect(getFullChainBonus(50)).toBe(25);
    expect(getFullChainBonus(100)).toBe(50);
    expect(getFullChainBonus(27)).toBe(13); // floor(13.5)
  });

  it('builds stage previews for 2 and 3 stage chains', () => {
    expect(getChainStagePreview(2)).toBe('Stage 1 → Stage 2');
    expect(getChainStagePreview(3)).toBe('Stage 1 → Stage 2 → Stage 3');
  });

  it('keeps only logical days whose full chain was completed', () => {
    const dates = [
      ts(2026, 6, 15, 8),
      ts(2026, 6, 15, 9),
      ts(2026, 6, 15, 10), // June 15: 3 completions
      ts(2026, 6, 16, 8),
      ts(2026, 6, 16, 9), // June 16: 2 completions
      ts(2026, 6, 17, 8), // June 17: 1 completion
    ];

    expect(getFullChainDates(dates, 2)).toHaveLength(2); // June 15 and 16
    expect(getFullChainDates(dates, 3)).toHaveLength(1); // June 15 only
    expect(getFullChainDates(dates, 1)).toEqual(dates);

    // Completions before the rollover hour belong to the previous logical day.
    setDayStartHour(4);
    const rolloverDates = [
      ts(2026, 6, 16, 2), // logical June 15
      ts(2026, 6, 16, 4, 1), // logical June 16
      ts(2026, 6, 16, 5), // logical June 16
    ];
    expect(getFullChainDates(rolloverDates, 2)).toEqual([rolloverDates[1]]);
  });

  it('counts only full-chain days toward a Daily chain streak', () => {
    const fullJune15 = [ts(2026, 6, 15, 8), ts(2026, 6, 15, 9), ts(2026, 6, 15, 10)];
    const partialJune16 = [ts(2026, 6, 16, 8), ts(2026, 6, 16, 9)];
    const fullJune16 = [...partialJune16, ts(2026, 6, 16, 10)];

    // Partial progress today does not extend the streak yet, but keeps yesterday's alive.
    expect(getChainStreak('Daily', [...fullJune15, ...partialJune16], 3, ts(2026, 6, 16, 23))).toEqual({
      current: 1,
      longest: 1,
    });
    // Completing the final stage today extends the streak.
    expect(getChainStreak('Daily', [...fullJune15, ...fullJune16], 3, ts(2026, 6, 16, 23))).toEqual({
      current: 2,
      longest: 2,
    });
    // Next day with no completion yet: yesterday's fully-completed chain keeps the streak alive.
    expect(getChainStreak('Daily', [...fullJune15, ...fullJune16], 3, ts(2026, 6, 17, 9))).toEqual({
      current: 2,
      longest: 2,
    });
    // Once the day is over, a partial day breaks the streak.
    expect(
      getChainStreak('Daily', [...fullJune15, ...partialJune16], 3, ts(2026, 6, 17, 9)),
    ).toEqual({ current: 0, longest: 1 });
  });

  it('counts full-chain scheduled occurrences for MWF chains and skips off-days', () => {
    // June 2026: Mon 15, Wed 17, Fri 19, Sat 20, Mon 22
    const monday = [ts(2026, 6, 15, 8), ts(2026, 6, 15, 9)];
    const wednesdayPartial = [ts(2026, 6, 17, 8)];
    const wednesdayFull = [...wednesdayPartial, ts(2026, 6, 17, 9)];

    // Partial Wednesday still leaves Monday's streak alive during Wednesday.
    expect(
      getChainStreak('MWF', [...monday, ...wednesdayPartial], 2, ts(2026, 6, 17, 23)),
    ).toEqual({ current: 1, longest: 1 });
    // Thursday: Wednesday is over without a full chain, so the streak breaks.
    expect(
      getChainStreak('MWF', [...monday, ...wednesdayPartial], 2, ts(2026, 6, 18, 9)),
    ).toEqual({ current: 0, longest: 1 });

    const throughWednesday = [...monday, ...wednesdayFull];
    // Off-days (Thu/Fri before Friday is due) keep the streak alive.
    expect(getChainStreak('MWF', throughWednesday, 2, ts(2026, 6, 18, 9))).toEqual({
      current: 2,
      longest: 2,
    });
    expect(getChainStreak('MWF', throughWednesday, 2, ts(2026, 6, 19, 9))).toEqual({
      current: 2,
      longest: 2,
    });
    // Missing Friday breaks the streak once Saturday starts.
    expect(getChainStreak('MWF', throughWednesday, 2, ts(2026, 6, 20, 9))).toEqual({
      current: 0,
      longest: 2,
    });
  });

  it('keeps TTHS chain streaks on scheduled days only', () => {
    // Tue 16, Thu 18, Sat 20
    const tuesday = [ts(2026, 6, 16, 8), ts(2026, 6, 16, 9)];
    const thursday = [ts(2026, 6, 18, 8), ts(2026, 6, 18, 9)];
    expect(getChainStreak('TTHS', [...tuesday, ...thursday], 2, ts(2026, 6, 19, 9))).toEqual({
      current: 2,
      longest: 2,
    });
    // Friday is an off-day: keep the streak alive.
    expect(getChainStreak('TTHS', [...tuesday, ...thursday], 2, ts(2026, 6, 19, 9))).toEqual({
      current: 2,
      longest: 2,
    });
    // Missing Saturday breaks it once Sunday starts (and stays broken on Monday).
    expect(getChainStreak('TTHS', [...tuesday, ...thursday], 2, ts(2026, 6, 21, 9))).toEqual({
      current: 0,
      longest: 2,
    });
    expect(getChainStreak('TTHS', [...tuesday, ...thursday], 2, ts(2026, 6, 22, 9))).toEqual({
      current: 0,
      longest: 2,
    });
  });

  it('groups chain days by logical day when the day rollover is configured', () => {
    setDayStartHour(4);
    const dates = [
      ts(2026, 7, 1, 2), // logical June 30 (1 completion, partial)
      ts(2026, 7, 1, 4, 1), // logical July 1 (1 completion)
      ts(2026, 7, 1, 5), // logical July 1 (second completion -> full chain)
    ];
    expect(getChainStreak('Daily', dates, 2, ts(2026, 7, 2, 3))).toEqual({
      current: 1,
      longest: 1,
    });
  });
});
