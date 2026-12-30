import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useHabitsStore } from '../habits';
import { DIFFICULTY_XP } from '../../types';
import type { ChainLength, QuestFrequency } from '../../types';
import { setDayStartHour } from '../../utils/dates';

// Monday 2026-06-15 12:00 local time. June has no DST transitions in the test timezone.
const BASE = new Date(2026, 5, 15, 12, 0, 0).getTime();

function goToDay(day: number, hour = 12, minute = 0): void {
  // `day` is relative to June 2026; values above 30 roll over into July automatically.
  vi.setSystemTime(new Date(2026, 5, day, hour, minute, 0, 0));
}

function setup() {
  setActivePinia(createPinia());
  return useHabitsStore();
}

/** Time travel does not invalidate Vue computeds that read the clock; nudge their reactive deps. */
function refresh(store: ReturnType<typeof useHabitsStore>): void {
  store.habits = [...store.habits];
  store.completions = [...store.completions];
}

function makeHabit(
  store: ReturnType<typeof useHabitsStore>,
  overrides: Partial<{
    name: string;
    difficulty: 'Easy' | 'Normal' | 'Hard' | 'S-Rank';
    frequency: QuestFrequency;
    stat: 'STR' | 'AGI' | 'INT' | 'VIT' | 'SENSE';
    deadline: number | null;
    chainLength: ChainLength | null;
  }> = {},
) {
  return store.createHabit({
    name: overrides.name ?? 'Morning Run',
    description: 'Run 5k',
    difficulty: overrides.difficulty ?? 'Normal',
    frequency: overrides.frequency ?? 'Daily',
    stat: overrides.stat ?? 'STR',
    deadline: overrides.deadline ?? null,
    chainLength: overrides.chainLength ?? null,
  });
}

describe('useHabitsStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    goToDay(15);
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.useRealTimers();
    setDayStartHour(0);
  });

  describe('createHabit', () => {
    it('creates an active habit with difficulty XP and empty streak state', () => {
      const store = setup();
      const habit = makeHabit(store, { difficulty: 'Hard' });

      expect(habit.id).toMatch(/^\d+-[a-z0-9]+$/);
      expect(habit.name).toBe('Morning Run');
      expect(habit.description).toBe('Run 5k');
      expect(habit.difficulty).toBe('Hard');
      expect(habit.frequency).toBe('Daily');
      expect(habit.stat).toBe('STR');
      expect(habit.deadline).toBeNull();
      expect(habit.chainLength).toBeNull();
      expect(habit.xpReward).toBe(DIFFICULTY_XP.Hard);
      expect(habit.isActive).toBe(true);
      expect(habit.currentStreak).toBe(0);
      expect(habit.longestStreak).toBe(0);
      expect(habit.lastCompletedAt).toBeNull();
      expect(habit.completions).toEqual([]);
      expect(habit.createdAt).toBe(BASE);
      expect(habit.updatedAt).toBe(BASE);
      expect(store.habits).toEqual([habit]);
      expect(store.activeHabits).toEqual([habit]);
    });

    it('assigns the right XP reward for every difficulty', () => {
      const store = setup();
      const easy = makeHabit(store, { difficulty: 'Easy' });
      const normal = makeHabit(store, { difficulty: 'Normal' });
      const hard = makeHabit(store, { difficulty: 'Hard' });
      const sRank = makeHabit(store, { difficulty: 'S-Rank' });

      expect([easy, normal, hard, sRank].map((h) => h.xpReward)).toEqual([10, 25, 50, 100]);
    });
  });

  describe('daily quests', () => {
    it('awards base XP on the first completion and rejects a second completion the same day', () => {
      const store = setup();
      const habit = makeHabit(store);

      const first = store.completeHabit(habit.id);
      expect(first).toEqual({ xpGained: 25, streak: 1 });
      expect(store.completions).toHaveLength(1);
      expect(store.completions[0]).toMatchObject({
        habitId: habit.id,
        completedAt: BASE,
        xpGained: 25,
        streakAtCompletion: 1,
      });
      expect(habit.currentStreak).toBe(1);
      expect(habit.longestStreak).toBe(1);
      expect(habit.lastCompletedAt).toBe(BASE);
      expect(habit.completions).toEqual([BASE]);
      expect(store.isHabitCompletedToday(habit.id)).toBe(true);

      // Later the same day
      goToDay(15, 23);
      expect(store.completeHabit(habit.id)).toBeNull();
      expect(store.completions).toHaveLength(1);
    });

    it('increases XP by 10% per streak day on consecutive days', () => {
      const store = setup();
      const habit = makeHabit(store);

      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 1 });

      goToDay(16);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 2 }); // floor(25 * 1.1)

      goToDay(17);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 30, streak: 3 }); // floor(25 * 1.2)

      expect(habit.currentStreak).toBe(3);
      expect(habit.longestStreak).toBe(3);
      expect(habit.completions).toHaveLength(3);
    });

    it('resets the streak after a missed day but keeps the longest streak', () => {
      const store = setup();
      const habit = makeHabit(store);

      store.completeHabit(habit.id);
      goToDay(16);
      store.completeHabit(habit.id);
      goToDay(17);
      store.completeHabit(habit.id);
      expect(habit.currentStreak).toBe(3);

      // Skip June 18, complete again on June 19
      goToDay(19);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 1 });
      expect(habit.currentStreak).toBe(1);
      expect(habit.longestStreak).toBe(3);
    });

    it('drops the streak bonus when a full day is skipped before completing again', () => {
      const store = setup();
      const habit = makeHabit(store);

      store.completeHabit(habit.id); // Jun 15
      goToDay(18); // skipped Jun 16 and 17 -> streak was broken before this completion
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 1 });
      expect(habit.longestStreak).toBe(1);
    });

    it('allows another completion once the calendar day rolls over', () => {
      const store = setup();
      const habit = makeHabit(store);

      store.completeHabit(habit.id);
      goToDay(15, 23, 59);
      expect(store.completeHabit(habit.id)).toBeNull();
      goToDay(16, 0, 1);
      expect(store.completeHabit(habit.id)).not.toBeNull();
      expect(store.isHabitCompletedToday(habit.id)).toBe(true);
    });

    it('returns null for an unknown habit', () => {
      const store = setup();
      expect(store.completeHabit('missing')).toBeNull();
    });

    it('keeps each habit completion period independent', () => {
      const store = setup();
      const a = makeHabit(store, { name: 'A' });
      const b = makeHabit(store, { name: 'B' });

      expect(store.completeHabit(a.id)).not.toBeNull();
      expect(store.completeHabit(a.id)).toBeNull();
      expect(store.completeHabit(b.id)).not.toBeNull();
      expect(store.totalCompletions).toBe(2);
    });
  });

  describe('weekly quests', () => {
    it('allows one completion per Monday-Sunday week with a per-week streak bonus', () => {
      const store = setup();
      const habit = makeHabit(store, { frequency: 'Weekly', difficulty: 'Hard' }); // 50 XP

      // Week of Mon Jun 15
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 50, streak: 1 });
      expect(store.completeHabit(habit.id)).toBeNull();
      expect(store.isHabitCompletedThisWeek(habit.id)).toBe(true);

      // Thursday of the same week is still blocked
      goToDay(18);
      expect(store.completeHabit(habit.id)).toBeNull();

      // Sunday end of the same week is still blocked
      goToDay(21, 23, 59);
      expect(store.completeHabit(habit.id)).toBeNull();

      // Next Monday: new week, streak 1 -> 2, floor(50 * 1.1) = 55
      goToDay(22, 0, 1);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 55, streak: 2 });

      // Third consecutive week: streak 2 -> 3, floor(50 * 1.2) = 60
      goToDay(29);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 60, streak: 3 });
      expect(habit.currentStreak).toBe(3);
      expect(habit.longestStreak).toBe(3);
    });

    it('resets the weekly streak after skipping a full week', () => {
      const store = setup();
      const habit = makeHabit(store, { frequency: 'Weekly' });

      store.completeHabit(habit.id); // week of Jun 15
      goToDay(22);
      store.completeHabit(habit.id); // week of Jun 22
      expect(habit.currentStreak).toBe(2);

      // Skip the week of Jun 29 entirely, complete on Mon Jul 6
      goToDay(22 + 14);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 1 });
      expect(habit.currentStreak).toBe(1);
      expect(habit.longestStreak).toBe(2);
    });

    it('counts a weekly quest as current on Sunday when it was completed on Monday', () => {
      const store = setup();
      const habit = makeHabit(store, { frequency: 'Weekly' });

      store.completeHabit(habit.id); // Monday Jun 15
      goToDay(21, 23); // Sunday Jun 21, same week
      const entry = store.weeklyQuests.find((q) => q.habit.id === habit.id);
      expect(entry?.completedThisWeek).toBe(true);
      expect(entry?.streak).toBe(1);
    });
  });

  describe('MWF and TTHS scheduled quests', () => {
    it('only allows MWF completions on Mon/Wed/Fri and locks off-days with the next due day', () => {
      const store = setup();
      const habit = makeHabit(store, { frequency: 'MWF' });

      // Mon Jun 15
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 1 });

      // Tue Jun 16: rest day
      goToDay(16);
      refresh(store);
      let entry = store.todayQuests.find((q) => q.habit.id === habit.id);
      expect(entry).toMatchObject({
        restDay: true,
        restDayMessage: 'Rest day • Next: Wed',
        completedToday: false,
        completionCount: 0,
        periodTarget: 1,
        streak: 1,
        xpReward: 27,
      });
      expect(store.completeHabit(habit.id)).toBeNull();
      expect(store.completions).toHaveLength(1);

      // Wed Jun 17: scheduled
      goToDay(17);
      refresh(store);
      entry = store.todayQuests.find((q) => q.habit.id === habit.id);
      expect(entry).toMatchObject({
        restDay: false,
        restDayMessage: undefined,
        completedToday: false,
        streak: 1,
        xpReward: 27,
      });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 2 });

      // Thu Jun 18: rest day
      goToDay(18);
      refresh(store);
      entry = store.todayQuests.find((q) => q.habit.id === habit.id);
      expect(entry).toMatchObject({
        restDay: true,
        restDayMessage: 'Rest day • Next: Fri',
        completedToday: false,
        streak: 2,
        xpReward: 30,
      });
      expect(store.completeHabit(habit.id)).toBeNull();

      // Fri Jun 19: scheduled
      goToDay(19);
      refresh(store);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 30, streak: 3 });
      entry = store.todayQuests.find((q) => q.habit.id === habit.id);
      expect(entry).toMatchObject({
        restDay: false,
        completedToday: true,
        completionCount: 1,
        streak: 3,
        xpReward: 30,
      });

      // Sat Jun 20: rest day, next due Monday
      goToDay(20);
      refresh(store);
      entry = store.todayQuests.find((q) => q.habit.id === habit.id);
      expect(entry).toMatchObject({
        restDay: true,
        restDayMessage: 'Rest day • Next: Mon',
        completedToday: false,
        streak: 3,
      });
      expect(store.completeHabit(habit.id)).toBeNull();
    });

    it('breaks the streak after a missed scheduled day while off-days keep it alive', () => {
      const store = setup();
      const habit = makeHabit(store, { frequency: 'MWF' });

      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 1 }); // Mon Jun 15

      // Skip Wed Jun 17 and complete Fri Jun 19: the scheduled streak restarts.
      goToDay(19);
      refresh(store);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        restDay: false,
        completedToday: false,
        streak: 0,
        xpReward: 25,
      });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 1 });
      expect(habit.currentStreak).toBe(1);
      expect(habit.longestStreak).toBe(1);

      // Off-days (Sat/Sun/Tue/Thu) never break the streak.
      goToDay(22); // Mon Jun 22
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 2 });
      goToDay(24); // Wed Jun 24
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 30, streak: 3 });
      goToDay(26); // Fri Jun 26
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 32, streak: 4 });
      expect(habit.currentStreak).toBe(4);
      expect(habit.longestStreak).toBe(4);
    });

    it('only allows TTHS completions on Tue/Thu/Sat', () => {
      const store = setup();
      const habit = makeHabit(store, { frequency: 'TTHS' });

      // Mon Jun 15: rest day
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        restDay: true,
        restDayMessage: 'Rest day • Next: Tue',
      });
      expect(store.completeHabit(habit.id)).toBeNull();

      goToDay(16); // Tue
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 1 });
      goToDay(18); // Thu
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 2 });
      goToDay(20); // Sat
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 30, streak: 3 });

      goToDay(21); // Sun: rest day
      refresh(store);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        restDay: true,
        restDayMessage: 'Rest day • Next: Tue',
        completedToday: false,
        streak: 3,
      });
      expect(store.completeHabit(habit.id)).toBeNull();

      goToDay(22); // Mon: rest day
      refresh(store);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        restDay: true,
        restDayMessage: 'Rest day • Next: Tue',
      });
      expect(store.completeHabit(habit.id)).toBeNull();

      goToDay(23); // Tue
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 32, streak: 4 });
    });

    it('uses the logical day when deciding MWF scheduled days', () => {
      setDayStartHour(4);
      const store = setup();
      const habit = makeHabit(store, { frequency: 'MWF' });

      goToDay(15, 2); // Monday 02:00 -> still logical Sunday
      refresh(store);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        restDay: true,
        restDayMessage: 'Rest day • Next: Mon',
      });
      expect(store.completeHabit(habit.id)).toBeNull();

      goToDay(15, 4, 1); // Monday 04:01 -> logical Monday
      refresh(store);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)?.restDay).toBe(false);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 1 });
    });
  });

  describe('BiMonthly quests', () => {
    it('allows two completions per logical month, then locks until the next month', () => {
      const store = setup();
      const habit = makeHabit(store, { frequency: 'BiMonthly' });

      goToDay(5); // Jun 5
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 0 });
      let entry = store.todayQuests.find((q) => q.habit.id === habit.id);
      expect(entry).toMatchObject({
        completedToday: false,
        completionCount: 1,
        periodTarget: 2,
        streak: 0,
        xpReward: 25,
      });

      // Any days count: a second completion on the same day fulfills the month.
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 1 });
      expect(store.completeHabit(habit.id)).toBeNull();
      entry = store.todayQuests.find((q) => q.habit.id === habit.id);
      expect(entry).toMatchObject({
        completedToday: true,
        completionCount: 2,
        periodTarget: 2,
        streak: 1,
        xpReward: 25,
      });
      expect(habit.currentStreak).toBe(1);
      expect(habit.longestStreak).toBe(1);

      // Next logical month unlocks a fresh quota and scales XP by the 1-month streak.
      vi.setSystemTime(new Date(2026, 6, 1, 12, 0, 0)); // Jul 1
      refresh(store);
      entry = store.todayQuests.find((q) => q.habit.id === habit.id);
      expect(entry).toMatchObject({
        completedToday: false,
        completionCount: 0,
        periodTarget: 2,
        streak: 1,
        xpReward: 27,
      });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 1 });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 2 });
      expect(store.completeHabit(habit.id)).toBeNull();
      expect(habit.currentStreak).toBe(2);
      expect(habit.longestStreak).toBe(2);
    });

    it('undoes the most recent completion in the current month one at a time', () => {
      const store = setup();
      const habit = makeHabit(store, { frequency: 'BiMonthly' });

      goToDay(5);
      store.completeHabit(habit.id);
      goToDay(20);
      store.completeHabit(habit.id);
      expect(store.completions).toHaveLength(2);

      expect(store.uncompleteHabit(habit.id)).toEqual({ xpLost: 25 });
      expect(store.completions).toHaveLength(1);
      expect(store.completions[0].completedAt).toBe(new Date(2026, 5, 5, 12).getTime());
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        completedToday: false,
        completionCount: 1,
        periodTarget: 2,
        streak: 0,
      });
      expect(habit.currentStreak).toBe(0);
      expect(habit.lastCompletedAt).toBe(new Date(2026, 5, 5, 12).getTime());

      // A second undo removes the remaining current-month completion.
      expect(store.uncompleteHabit(habit.id)).toEqual({ xpLost: 25 });
      expect(store.completions).toEqual([]);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        completedToday: false,
        completionCount: 0,
      });
      expect(store.uncompleteHabit(habit.id)).toBeNull();
    });

    it('rolls the BiMonthly quota over at the configured day-start hour', () => {
      setDayStartHour(4);
      const store = setup();
      const habit = makeHabit(store, { frequency: 'BiMonthly' });

      goToDay(30, 23); // Logical June 30
      expect(store.completeHabit(habit.id)).not.toBeNull();

      vi.setSystemTime(new Date(2026, 6, 1, 2, 0, 0)); // July 1 02:00 -> still logical June 30
      expect(store.completeHabit(habit.id)).not.toBeNull();
      expect(store.completeHabit(habit.id)).toBeNull();

      vi.setSystemTime(new Date(2026, 6, 1, 4, 1, 0)); // Logical July 1
      refresh(store);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        completedToday: false,
        completionCount: 0,
        periodTarget: 2,
        streak: 1,
      });
      expect(store.completeHabit(habit.id)).not.toBeNull();
    });
  });

  describe('optional deadlines', () => {
    it('stores a deadline and never blocks completion once it has passed', () => {
      const store = setup();
      const past = new Date(2026, 5, 14, 12).getTime();
      const habit = makeHabit(store, { deadline: past });

      expect(habit.deadline).toBe(past);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)?.xpReward).toBe(25);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 1 });

      store.updateHabit(habit.id, { deadline: null });
      expect(store.habits[0].deadline).toBeNull();
    });
  });

  describe('chain quests', () => {
    it('completes sequential stages in order and awards the full-chain bonus only on the final stage', () => {
      const store = setup();
      const habit = makeHabit(store, { frequency: 'Daily', chainLength: 2 });

      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        completedToday: false,
        completionCount: 0,
        periodTarget: 2,
        streak: 0,
        xpReward: 25,
      });

      // Stage 1: normal XP, no streak extension yet.
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 0 });
      expect(store.completions[0]).toMatchObject({
        xpGained: 25,
        streakAtCompletion: 0,
        chainStage: 1,
        chainSize: 2,
      });
      expect(store.completions[0].chainBonus).toBeUndefined();
      expect(store.isHabitCompletedToday(habit.id)).toBe(false);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        completedToday: false,
        completionCount: 1,
        periodTarget: 2,
        streak: 0,
        xpReward: 25,
      });

      // Stage 2 is final: normal 25 XP + floor(25 * 0.5) = 12 bonus, and the streak extends.
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 37, streak: 1 });
      expect(store.completions[1]).toMatchObject({
        xpGained: 37,
        streakAtCompletion: 1,
        chainStage: 2,
        chainSize: 2,
        chainBonus: 12,
      });
      expect(habit.currentStreak).toBe(1);
      expect(habit.longestStreak).toBe(1);
      expect(store.isHabitCompletedToday(habit.id)).toBe(true);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        completedToday: true,
        completionCount: 2,
        periodTarget: 2,
        streak: 1,
        xpReward: 25,
      });

      // Full chain: no extra completions are accepted today.
      expect(store.completeHabit(habit.id)).toBeNull();
      expect(store.completions).toHaveLength(2);
    });

    it('scales normal stage XP with the streak while keeping the full-chain bonus fixed', () => {
      const store = setup();
      const habit = makeHabit(store, { frequency: 'Daily', chainLength: 2 });

      // Day 1: 25 + (25 + 12) = 62 XP, streak 1.
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 0 });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 37, streak: 1 });

      // Day 2: streak 1 -> normal XP is floor(25 * 1.1) = 27 for each stage; bonus stays 12.
      goToDay(16);
      refresh(store);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        completedToday: false,
        completionCount: 0,
        periodTarget: 2,
        streak: 1,
        xpReward: 27,
      });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 1 });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 39, streak: 2 });
      expect(store.completions[3]).toMatchObject({ xpGained: 39, chainBonus: 12 });
      expect(habit.currentStreak).toBe(2);
    });

    it('resets the chain on the configured day rollover boundary', () => {
      setDayStartHour(4);
      const store = setup();
      const habit = makeHabit(store, { frequency: 'Daily', chainLength: 2 });

      goToDay(15, 23);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 0 });

      // June 16 02:00 is still logical June 15 -> the second stage finishes the same chain.
      vi.setSystemTime(new Date(2026, 5, 16, 2, 0, 0));
      refresh(store);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        completedToday: false,
        completionCount: 1,
        periodTarget: 2,
      });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 37, streak: 1 });
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        completedToday: true,
        completionCount: 2,
        streak: 1,
      });

      // June 16 04:01 is logical June 16 -> a fresh chain starts, streak stays alive.
      vi.setSystemTime(new Date(2026, 5, 16, 4, 1, 0));
      refresh(store);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        completedToday: false,
        completionCount: 0,
        periodTarget: 2,
        streak: 1,
        xpReward: 27,
      });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 1 });
      expect(store.completions).toHaveLength(3);
    });

    it('only counts full chains toward the streak and breaks it after a missed partial day rolls over', () => {
      const store = setup();
      const habit = makeHabit(store, { frequency: 'Daily', chainLength: 3 });

      // Day 1 full chain: 25 + 25 + (25 + 12) = 87 XP, streak 1.
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 0 });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 0 });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 37, streak: 1 });

      // Day 2 partial (2/3): streak stays at 1 while the day is still open.
      goToDay(16);
      refresh(store);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 1 });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 1 });
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        completedToday: false,
        completionCount: 2,
        periodTarget: 3,
        streak: 1,
      });

      // Day 3: the incomplete chain broke the streak.
      goToDay(17);
      refresh(store);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        completedToday: false,
        completionCount: 0,
        periodTarget: 3,
        streak: 0,
        xpReward: 25,
      });
      // A fresh full chain restarts the current streak at 1 and leaves longest at 1.
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 0 });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 0 });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 37, streak: 1 });
      expect(habit.currentStreak).toBe(1);
      expect(habit.longestStreak).toBe(1);
    });

    it('undoes only the most recent stage and reverses the full-chain bonus with the final stage', () => {
      const store = setup();
      const habit = makeHabit(store, { frequency: 'Daily', chainLength: 3 });

      // Day 1: full 3-stage chain (25 + 25 + 37), streak 1.
      goToDay(15, 12, 0);
      store.completeHabit(habit.id);
      goToDay(15, 12, 5);
      store.completeHabit(habit.id);
      goToDay(15, 12, 10);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 37, streak: 1 });

      // Day 2: full 3-stage chain (27 + 27 + 39), streak 2.
      goToDay(16, 12, 0);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 1 });
      goToDay(16, 12, 5);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 1 });
      goToDay(16, 12, 10);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 39, streak: 2 });
      expect(store.completions).toHaveLength(6);

      // Undo final stage: reverses 27 + 12 bonus = 39 XP and re-locks the stage.
      expect(store.uncompleteHabit(habit.id)).toEqual({ xpLost: 39 });
      expect(store.completions).toHaveLength(5);
      expect(store.completions.filter((c) => c.habitId === habit.id).map((c) => c.chainStage)).toEqual([
        1, 2, 3, 1, 2,
      ]);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        completedToday: false,
        completionCount: 2,
        periodTarget: 3,
        streak: 1,
        xpReward: 27,
      });
      expect(habit.currentStreak).toBe(1);
      expect(habit.longestStreak).toBe(2);
      expect(habit.lastCompletedAt).toBe(new Date(2026, 5, 16, 12, 5).getTime());

      // Undo again removes stage 2, then stage 1, without touching day 1.
      expect(store.uncompleteHabit(habit.id)).toEqual({ xpLost: 27 });
      expect(store.uncompleteHabit(habit.id)).toEqual({ xpLost: 27 });
      expect(store.completions).toHaveLength(3);
      expect(store.completions.every((c) => new Date(c.completedAt).getDate() === 15)).toBe(true);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        completedToday: false,
        completionCount: 0,
        periodTarget: 3,
        streak: 1,
        xpReward: 27,
      });
      expect(store.uncompleteHabit(habit.id)).toBeNull();
    });

    it('runs MWF chains on scheduled days and keeps off-days locked as rest days', () => {
      const store = setup();
      const habit = makeHabit(store, { frequency: 'MWF', chainLength: 3 });

      // Monday Jun 15: three stages, full chain extends the streak on the final stage.
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 0 });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 0 });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 37, streak: 1 });
      expect(store.completeHabit(habit.id)).toBeNull();

      // Tuesday Jun 16: rest day, chain is not available.
      goToDay(16);
      refresh(store);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        restDay: true,
        restDayMessage: 'Rest day • Next: Wed',
        completedToday: false,
        completionCount: 0,
        periodTarget: 3,
        streak: 1,
        xpReward: 27,
      });
      expect(store.completeHabit(habit.id)).toBeNull();

      // Wednesday Jun 17: streak 1 scales each stage's normal XP to 27; bonus stays 12.
      goToDay(17);
      refresh(store);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 1 });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 1 });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 39, streak: 2 });
      expect(store.completeHabit(habit.id)).toBeNull();
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        restDay: false,
        completedToday: true,
        completionCount: 3,
        periodTarget: 3,
        streak: 2,
      });
    });

    it('runs TTHS chains on Tue/Thu/Sat only', () => {
      const store = setup();
      const habit = makeHabit(store, { frequency: 'TTHS', chainLength: 2 });

      // Monday Jun 15: rest day.
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        restDay: true,
        restDayMessage: 'Rest day • Next: Tue',
      });
      expect(store.completeHabit(habit.id)).toBeNull();

      // Tuesday Jun 16.
      goToDay(16);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 0 });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 37, streak: 1 });

      // Wednesday Jun 17: rest day, streak stays alive.
      goToDay(17);
      refresh(store);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        restDay: true,
        restDayMessage: 'Rest day • Next: Thu',
        completedToday: false,
        streak: 1,
        xpReward: 27,
      });
      expect(store.completeHabit(habit.id)).toBeNull();

      // Thursday Jun 18: fresh chain at streak 1.
      goToDay(18);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 1 });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 39, streak: 2 });
      expect(store.completeHabit(habit.id)).toBeNull();
    });

    it('ignores chains on unsupported cadences and clears them when switching cadence', () => {
      const store = setup();
      const weekly = makeHabit(store, { frequency: 'Weekly', chainLength: 3 });
      expect(weekly.chainLength).toBeNull();
      expect(store.completeHabit(weekly.id)).toEqual({ xpGained: 25, streak: 1 });
      expect(store.completions[0]).toMatchObject({ xpGained: 25, streakAtCompletion: 1 });
      expect(store.completions[0].chainStage).toBeUndefined();
      expect(store.weeklyQuests.find((q) => q.habit.id === weekly.id)).toMatchObject({
        completedThisWeek: true,
        streak: 1,
        xpReward: 25,
      });
      expect(store.completeHabit(weekly.id)).toBeNull();

      const biMonthly = makeHabit(store, { frequency: 'BiMonthly', chainLength: 2, name: 'Budget' });
      expect(biMonthly.chainLength).toBeNull();
      expect(store.completeHabit(biMonthly.id)).toEqual({ xpGained: 25, streak: 0 });
      expect(store.completeHabit(biMonthly.id)).toEqual({ xpGained: 25, streak: 1 });
      expect(store.completeHabit(biMonthly.id)).toBeNull();
      expect(store.completions.filter((c) => c.habitId === biMonthly.id)).toHaveLength(2);
      expect(store.completions.every((c) => c.chainStage === undefined)).toBe(true);

      // Switching a chain quest to Weekly clears the chain and it stays cleared going back to Daily.
      const daily = makeHabit(store, { frequency: 'Daily', chainLength: 2, name: 'Reading' });
      expect(daily.chainLength).toBe(2);
      store.updateHabit(daily.id, { frequency: 'Weekly', chainLength: 2 });
      expect(store.habits.find((h) => h.id === daily.id)?.chainLength).toBeNull();
      store.updateHabit(daily.id, { frequency: 'Daily' });
      expect(store.habits.find((h) => h.id === daily.id)?.chainLength).toBeNull();
    });

    it('uses the new chain target from that point forward when editing', () => {
      const store = setup();
      const habit = makeHabit(store, { frequency: 'Daily' });

      // Enabling a 2-stage chain after one plain completion today treats it as stage 1 of 2.
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 1 });
      store.updateHabit(habit.id, { chainLength: 2 });
      expect(store.habits.find((h) => h.id === habit.id)?.chainLength).toBe(2);
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)).toMatchObject({
        completedToday: false,
        completionCount: 1,
        periodTarget: 2,
        streak: 0,
        xpReward: 25,
      });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 37, streak: 1 });
      expect(store.habits.find((h) => h.id === habit.id)?.currentStreak).toBe(1);
      expect(store.completeHabit(habit.id)).toBeNull();

      // Lowering a 3-stage chain to 2 after two stages makes today's chain complete immediately.
      const study = makeHabit(store, { frequency: 'Daily', chainLength: 3, name: 'Study' });
      expect(store.completeHabit(study.id)).toEqual({ xpGained: 25, streak: 0 });
      expect(store.completeHabit(study.id)).toEqual({ xpGained: 25, streak: 0 });
      store.updateHabit(study.id, { chainLength: 2 });
      expect(store.todayQuests.find((q) => q.habit.id === study.id)).toMatchObject({
        completedToday: true,
        completionCount: 2,
        periodTarget: 2,
        streak: 1,
      });
      expect(store.completeHabit(study.id)).toBeNull();
    });

    it('keeps deadlines display-only for chain quests', () => {
      const store = setup();
      const habit = makeHabit(store, {
        frequency: 'Daily',
        chainLength: 2,
        deadline: BASE - 60 * 60 * 1000, // one hour before "now"
      });

      expect(habit.deadline).toBe(BASE - 60 * 60 * 1000);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 0 });
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 37, streak: 1 });
      expect(habit.currentStreak).toBe(1);
    });
  });

  describe('uncompleteHabit', () => {
    it('removes today’s completion and reports the XP to reverse', () => {
      const store = setup();
      const habit = makeHabit(store);

      store.completeHabit(habit.id); // Jun 15: 25 XP
      goToDay(16);
      store.completeHabit(habit.id); // Jun 16: 27 XP
      goToDay(17);
      store.completeHabit(habit.id); // Jun 17: 30 XP

      const undone = store.uncompleteHabit(habit.id);
      expect(undone).toEqual({ xpLost: 30 });
      expect(store.completions).toHaveLength(2);
      expect(store.getHabitCompletions(habit.id)).toHaveLength(2);
      expect(store.isHabitCompletedToday(habit.id)).toBe(false);
      expect(habit.currentStreak).toBe(2);
      expect(habit.lastCompletedAt).toBe(new Date(2026, 5, 16, 12).getTime());
      expect(habit.completions).toHaveLength(2);
      expect(habit.completions).not.toContain(new Date(2026, 5, 17, 12).getTime());

      // Nothing left to undo for today
      expect(store.uncompleteHabit(habit.id)).toBeNull();
    });

    it('recomputes the streak to zero when the only completion is undone', () => {
      const store = setup();
      const habit = makeHabit(store);

      store.completeHabit(habit.id);
      expect(store.uncompleteHabit(habit.id)).toEqual({ xpLost: 25 });
      expect(habit.currentStreak).toBe(0);
      expect(habit.lastCompletedAt).toBeNull();
      expect(habit.completions).toEqual([]);
      expect(store.completions).toHaveLength(0);
      // Longest streak is historical and is not rewritten by an undo
      expect(habit.longestStreak).toBe(1);
    });

    it('reports the XP of a completion recorded earlier today (streak bonus included)', () => {
      const store = setup();
      const habit = makeHabit(store);

      store.completeHabit(habit.id); // Jun 15
      goToDay(16, 9);
      store.completeHabit(habit.id); // Jun 16: 27 XP
      goToDay(16, 21);

      expect(store.uncompleteHabit(habit.id)).toEqual({ xpLost: 27 });
      expect(habit.currentStreak).toBe(1);
      expect(habit.lastCompletedAt).toBe(BASE);
    });

    it('only removes the current week for weekly quests', () => {
      const store = setup();
      const habit = makeHabit(store, { frequency: 'Weekly', difficulty: 'Hard' });

      store.completeHabit(habit.id); // week of Jun 15: 50 XP
      goToDay(22);
      store.completeHabit(habit.id); // week of Jun 22: 55 XP

      expect(store.uncompleteHabit(habit.id)).toEqual({ xpLost: 55 });
      expect(store.completions).toHaveLength(1);
      expect(store.isHabitCompletedThisWeek(habit.id)).toBe(false);
      expect(habit.currentStreak).toBe(1); // last week still completed -> streak stays alive
      expect(habit.lastCompletedAt).toBe(BASE);
    });

    it('returns null for an unknown habit or when nothing was completed', () => {
      const store = setup();
      const habit = makeHabit(store);

      expect(store.uncompleteHabit('missing')).toBeNull();
      expect(store.uncompleteHabit(habit.id)).toBeNull();
    });
  });

  describe('quest projections', () => {
    it('todayQuests reports completion, streak and the XP that completing now would award', () => {
      const store = setup();
      const habit = makeHabit(store);

      let entry = store.todayQuests.find((q) => q.habit.id === habit.id);
      expect(entry).toMatchObject({ completedToday: false, streak: 0, xpReward: 25 });

      store.completeHabit(habit.id); // Jun 15, streak becomes 1
      entry = store.todayQuests.find((q) => q.habit.id === habit.id);
      // Completing again is not possible today, so the displayed reward is the streak-0 reward.
      expect(entry).toMatchObject({ completedToday: true, streak: 1, xpReward: 25 });

      goToDay(16);
      refresh(store);
      entry = store.todayQuests.find((q) => q.habit.id === habit.id);
      expect(entry).toMatchObject({ completedToday: false, streak: 1, xpReward: 27 });
    });

    it('weeklyQuests reports completion, streak and XP for weekly habits only', () => {
      const store = setup();
      const weekly = makeHabit(store, { frequency: 'Weekly', name: 'Weekly Review' });
      makeHabit(store, { name: 'Daily Habit' });

      expect(store.todayQuests.map((q) => q.habit.name)).toEqual(['Daily Habit']);
      expect(store.weeklyQuests.map((q) => q.habit.name)).toEqual(['Weekly Review']);

      let entry = store.weeklyQuests.find((q) => q.habit.id === weekly.id);
      expect(entry).toMatchObject({ completedThisWeek: false, streak: 0, xpReward: 25 });

      store.completeHabit(weekly.id);
      entry = store.weeklyQuests.find((q) => q.habit.id === weekly.id);
      expect(entry).toMatchObject({ completedThisWeek: true, streak: 1, xpReward: 25 });

      goToDay(22);
      refresh(store);
      entry = store.weeklyQuests.find((q) => q.habit.id === weekly.id);
      expect(entry).toMatchObject({ completedThisWeek: false, streak: 1, xpReward: 27 });
    });

    it('excludes inactive habits from active projections', () => {
      const store = setup();
      const habit = makeHabit(store);
      store.toggleHabitActive(habit.id);

      expect(habit.isActive).toBe(false);
      expect(store.activeHabits).toHaveLength(0);
      expect(store.todayQuests).toEqual([]);
      expect(store.totalCompletions).toBe(0); // no completions recorded

      store.toggleHabitActive(habit.id);
      expect(habit.isActive).toBe(true);
      expect(store.todayQuests).toHaveLength(1);
    });

    it('groups active habits by stat', () => {
      const store = setup();
      makeHabit(store, { name: 'Push-ups', stat: 'STR' });
      const study = makeHabit(store, { name: 'Study', stat: 'INT' });
      makeHabit(store, { name: 'Meditate', stat: 'SENSE' });

      let grouped = store.habitsByStat;
      expect(grouped.STR.map((h) => h.name)).toEqual(['Push-ups']);
      expect(grouped.INT.map((h) => h.name)).toEqual(['Study']);
      expect(grouped.SENSE.map((h) => h.name)).toEqual(['Meditate']);
      expect(grouped.AGI).toEqual([]);
      expect(grouped.VIT).toEqual([]);

      store.toggleHabitActive(study.id);
      grouped = store.habitsByStat;
      expect(grouped.INT).toEqual([]);
    });

    it('counts total completions and today’s completions', () => {
      const store = setup();
      const a = makeHabit(store, { name: 'A' });
      const b = makeHabit(store, { name: 'B' });

      store.completeHabit(a.id);
      store.completeHabit(b.id);
      expect(store.totalCompletions).toBe(2);
      expect(store.todayCompletions).toBe(2);

      goToDay(16);
      refresh(store);
      expect(store.todayCompletions).toBe(0);
      store.completeHabit(a.id);
      expect(store.todayCompletions).toBe(1);
      expect(store.totalCompletions).toBe(3);
    });
  });

  describe('update and delete', () => {
    it('updates habit fields and refreshes updatedAt', () => {
      const store = setup();
      const habit = makeHabit(store);

      goToDay(16);
      store.updateHabit(habit.id, { name: 'Evening Run', difficulty: 'Hard' });
      // updateHabit replaces the record immutably, so read the updated habit from the store
      const updated = store.habits.find((h) => h.id === habit.id)!;
      expect(updated).not.toBe(habit);
      expect(updated.name).toBe('Evening Run');
      expect(updated.difficulty).toBe('Hard');
      expect(updated.updatedAt).toBe(new Date(2026, 5, 16, 12).getTime());
      expect(updated.xpReward).toBe(25); // reward is only derived at creation time
      expect(updated.createdAt).toBe(BASE);
    });

    it('ignores updates for an unknown habit', () => {
      const store = setup();
      expect(() => store.updateHabit('missing', { name: 'Nope' })).not.toThrow();
    });

    it('deletes a habit but keeps its snapshotted completion history', () => {
      const store = setup();
      const a = makeHabit(store, { name: 'A' });
      const b = makeHabit(store, { name: 'B' });
      store.completeHabit(a.id);
      store.completeHabit(b.id);

      store.deleteHabit(a.id);
      expect(store.habits.map((h) => h.id)).toEqual([b.id]);
      expect(store.completions.map((c) => c.habitId)).toEqual([a.id, b.id]);
      const history = store.getHabitCompletions(a.id);
      expect(history).toHaveLength(1);
      expect(history[0]).toMatchObject({ habitName: 'A', difficulty: 'Normal', stat: 'STR' });
    });

    it('drops legacy orphaned completions without a quest snapshot when deleting', () => {
      const store = setup();
      const habit = makeHabit(store);
      store.completions = [
        {
          id: 'legacy',
          habitId: habit.id,
          completedAt: BASE,
          xpGained: 25,
          streakAtCompletion: 1,
        },
      ];

      store.deleteHabit(habit.id);
      expect(store.completions).toEqual([]);
    });

    it('returns sorted completion dates newest first', () => {
      const store = setup();
      const habit = makeHabit(store);
      store.completeHabit(habit.id); // Jun 15
      goToDay(16);
      store.completeHabit(habit.id); // Jun 16
      goToDay(17);
      store.completeHabit(habit.id); // Jun 17

      expect(store.getHabitCompletionDates(habit.id)).toEqual([
        new Date(2026, 5, 17, 12).getTime(),
        new Date(2026, 5, 16, 12).getTime(),
        new Date(2026, 5, 15, 12).getTime(),
      ]);
    });
  });

  describe('configurable day rollover', () => {
    it('keeps early-morning completions in the previous logical day until the cutoff hour', () => {
      setDayStartHour(4);
      const store = setup();
      const habit = makeHabit(store);

      goToDay(15, 23);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 1 });

      goToDay(16, 2);
      expect(store.isHabitCompletedToday(habit.id)).toBe(true);
      expect(store.completeHabit(habit.id)).toBeNull();

      goToDay(16, 4, 1);
      expect(store.isHabitCompletedToday(habit.id)).toBe(false);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 2 });
      expect(store.completions).toHaveLength(2);
    });

    it('rolls weekly quests over on the logical Monday after the cutoff', () => {
      setDayStartHour(4);
      const store = setup();
      const habit = makeHabit(store, { frequency: 'Weekly' });

      goToDay(15, 2); // Monday 02:00 -> still logical Sunday of the previous week
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 1 });
      expect(store.isHabitCompletedThisWeek(habit.id)).toBe(true);

      goToDay(15, 4, 1); // Monday 04:01 -> new logical week, previous week still keeps streak alive
      expect(store.isHabitCompletedThisWeek(habit.id)).toBe(false);
      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 2 });
      expect(store.completions).toHaveLength(2);
    });

    it('counts yesterday before the cutoff when checking today', () => {
      setDayStartHour(4);
      vi.setSystemTime(new Date(2026, 5, 16, 2, 0));
      const store = setup();
      const habit = makeHabit(store);
      store.completeHabit(habit.id); // logical Jun 15
      expect(store.isHabitCompletedToday(habit.id)).toBe(true);
      expect(store.todayCompletions).toBe(1);

      goToDay(16, 4, 1); // logical Jun 16
      store.habits = [...store.habits];
      store.completions = [...store.completions];
      expect(store.isHabitCompletedToday(habit.id)).toBe(false);
      expect(store.todayCompletions).toBe(0);
    });
  });

  describe('completion snapshots and shadow bonuses', () => {
    it('records quest details on each completion so history survives edits and deletion', () => {
      const store = setup();
      const habit = makeHabit(store, { name: 'Study', difficulty: 'Hard', stat: 'INT' });
      store.completeHabit(habit.id);

      store.updateHabit(habit.id, { name: 'Deep Study', difficulty: 'Easy', stat: 'SENSE' });
      const [completion] = store.completions;
      expect(completion).toMatchObject({
        habitId: habit.id,
        habitName: 'Study',
        difficulty: 'Hard',
        stat: 'INT',
        xpGained: 50,
        streakAtCompletion: 1,
      });
    });

    it('awards matching shadow XP bonuses on completion, projections and undo', async () => {
      const store = setup();
      const { useShadowsStore } = await import('../shadows');
      const shadows = useShadowsStore();
      const habit = makeHabit(store, { stat: 'STR' }); // 25 base XP
      const intHabit = makeHabit(store, { name: 'Read', stat: 'INT' });

      await shadows.load([
        {
          id: 'shadow-str',
          habitId: 'other',
          habitName: 'Push-ups',
          stat: 'STR',
          level: 5, // +10%
          totalCompletions: 40,
          extractedAt: BASE,
          rank: 'D',
        },
      ]);

      // 25 + 10% = 27.5 -> 27
      expect(store.todayQuests.find((q) => q.habit.id === habit.id)?.xpReward).toBe(27);
      // Non-matching stat is unaffected
      expect(store.todayQuests.find((q) => q.habit.id === intHabit.id)?.xpReward).toBe(25);

      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 27, streak: 1 });
      expect(store.completions[0].xpGained).toBe(27);
      // Undo reverses the boosted amount that was actually awarded
      expect(store.uncompleteHabit(habit.id)).toEqual({ xpLost: 27 });
    });

    it('refuses a second completion when a shadow exists, as only one completion per period counts', async () => {
      const store = setup();
      const { useShadowsStore } = await import('../shadows');
      const shadows = useShadowsStore();
      const habit = makeHabit(store);
      await shadows.load([
        {
          id: 's',
          habitId: 'other',
          habitName: 'Other',
          stat: 'STR',
          level: 1,
          totalCompletions: 7,
          extractedAt: BASE,
          rank: 'E',
        },
      ]);

      expect(store.completeHabit(habit.id)).toEqual({ xpGained: 25, streak: 1 }); // 25 * 1.02 = 25.5 -> 25
      expect(store.completeHabit(habit.id)).toBeNull();
      expect(store.completions).toHaveLength(1);
    });
  });

  describe('load / persistence', () => {
    it('loads persisted habits and completions', async () => {
      const store = setup();
      const habit = makeHabit(store);
      const persistedHabit = { ...habit };
      const persistedCompletions = store.getPersistedData().completions;

      const fresh = setup();
      expect(fresh.isLoaded).toBe(false);
      await fresh.load([persistedHabit], persistedCompletions);
      expect(fresh.isLoaded).toBe(true);
      expect(fresh.habits).toHaveLength(1);
      expect(fresh.habits[0].name).toBe('Morning Run');
    });

    it('marks loaded without persisted data and returns copies from getPersistedData', async () => {
      const store = setup();
      makeHabit(store);
      const snapshot = store.getPersistedData();
      expect(snapshot.habits).toHaveLength(1);
      snapshot.habits.pop();
      expect(store.habits).toHaveLength(1);

      const fresh = setup();
      await fresh.load();
      expect(fresh.isLoaded).toBe(true);
      expect(fresh.habits).toEqual([]);
    });
  });
});
