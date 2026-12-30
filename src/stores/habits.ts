import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { Habit, HabitCompletion, HabitInput, StatType } from '../types';
import { DIFFICULTY_XP } from '../types';
import { generateId } from '../utils/dates';
import { calculateStatXpReward } from '../utils/xp';
import { applyShadowXpBonus } from '../utils/shadows';
import {
  getPeriodCompletionCount,
  getPeriodStartMs,
  getPeriodTarget,
  getQuestStreak,
  getRestDayMessage,
  isPeriodComplete,
  isScheduledOn,
} from '../utils/schedule';
import {
  getChainStreak,
  getEffectiveChainLength,
  getFullChainBonus,
  normalizeChainLength,
} from '../utils/chain';
import { currentTime } from '../composables/useClock';
import { useShadowsStore } from './shadows';

export const useHabitsStore = defineStore('habits', () => {
  const shadowsStore = useShadowsStore();
  const habits = ref<Habit[]>([]);
  const completions = ref<HabitCompletion[]>([]);
  const isLoaded = ref(false);

  /** XP for completing a quest now, including streak scaling and matching shadow bonuses. */
  function xpForCompletion(habit: Habit, streak: number): number {
    const baseXp = calculateStatXpReward(habit.xpReward, streak);
    return applyShadowXpBonus(baseXp, shadowsStore.getXpBonusForStat(habit.stat));
  }

  async function load(persistedHabits?: Habit[], persistedCompletions?: HabitCompletion[]) {
    if (persistedHabits) habits.value = persistedHabits;
    if (persistedCompletions) completions.value = persistedCompletions;
    isLoaded.value = true;
  }

  function getPersistedData() {
    return {
      habits: [...habits.value],
      completions: [...completions.value],
    };
  }

  function getHabitCompletions(habitId: string): HabitCompletion[] {
    return completions.value.filter(c => c.habitId === habitId);
  }

  function getHabitCompletionDates(habitId: string): number[] {
    return getHabitCompletions(habitId).map(c => c.completedAt).sort((a, b) => b - a);
  }

  const activeHabits = computed(() => habits.value.filter(h => h.isActive));

  /**
   * Quests shown in Today's list: every cadence except Weekly (shown separately).
   * MWF / TTHS quests stay visible on off-days with `restDay: true` so the UI can lock them.
   */
  const todayQuests = computed(() => {
    const now = currentTime();
    return activeHabits.value.filter(h => h.frequency !== 'Weekly').map(habit => {
      const dates = getHabitCompletionDates(habit.id);
      const restDay = !isScheduledOn(habit.frequency, now);
      const chainSize = getEffectiveChainLength(habit);
      const rawCount = getPeriodCompletionCount(habit.frequency, dates, now);
      const completionCount = chainSize ? Math.min(rawCount, chainSize) : rawCount;
      const completedToday = chainSize
        ? completionCount >= chainSize
        : isPeriodComplete(habit.frequency, dates, now);
      const { current: streak } = chainSize
        ? getChainStreak(habit.frequency, dates, chainSize, now)
        : getQuestStreak(habit.frequency, dates, now);
      // XP reward shown is always what completing *now* would award (streak before this completion)
      const rewardStreak = completedToday ? Math.max(streak - 1, 0) : streak;

      return {
        habit,
        completedToday,
        restDay,
        restDayMessage: restDay ? getRestDayMessage(habit.frequency, now) : undefined,
        completionCount,
        periodTarget: chainSize ?? getPeriodTarget(habit.frequency),
        streak,
        xpReward: xpForCompletion(habit, rewardStreak),
      };
    });
  });

  const weeklyQuests = computed(() => {
    const now = currentTime();
    return activeHabits.value.filter(h => h.frequency === 'Weekly').map(habit => {
      const dates = getHabitCompletionDates(habit.id);
      const completedThisWeek = isPeriodComplete('Weekly', dates, now);
      const { current: streak } = getQuestStreak('Weekly', dates, now);
      const rewardStreak = completedThisWeek ? Math.max(streak - 1, 0) : streak;

      return {
        habit,
        completedThisWeek,
        streak,
        xpReward: xpForCompletion(habit, rewardStreak),
      };
    });
  });

  function createHabit(data: HabitInput) {
    const now = Date.now();
    const habit: Habit = {
      ...data,
      deadline: data.deadline ?? null,
      chainLength: normalizeChainLength(data.frequency, data.chainLength),
      id: generateId(),
      xpReward: DIFFICULTY_XP[data.difficulty],
      createdAt: now,
      updatedAt: now,
      currentStreak: 0,
      longestStreak: 0,
      lastCompletedAt: null,
      completions: [],
      isActive: true,
    };
    habits.value.push(habit);
    return habit;
  }

  function updateHabit(id: string, updates: Partial<Habit>) {
    const index = habits.value.findIndex(h => h.id === id);
    if (index !== -1) {
      const next = { ...habits.value[index], ...updates, updatedAt: Date.now() };
      // Chain quests only apply to Daily / MWF / TTHS; switching cadence clears any stale value.
      next.chainLength = normalizeChainLength(next.frequency, next.chainLength);
      habits.value[index] = next;
    }
  }

  function deleteHabit(id: string) {
    habits.value = habits.value.filter(h => h.id !== id);
    // Preserve completion history for the deleted quest when it has a snapshot of the quest
    // details; drop legacy orphaned records that would show up as "Unknown".
    completions.value = completions.value.filter(
      c => c.habitId !== id || c.habitName !== undefined,
    );
  }

  function toggleHabitActive(id: string) {
    const habit = habits.value.find(h => h.id === id);
    if (habit) {
      habit.isActive = !habit.isActive;
      habit.updatedAt = Date.now();
    }
  }

  function completeHabit(habitId: string): { xpGained: number; streak: number } | null {
    const habit = habits.value.find(h => h.id === habitId);
    if (!habit) return null;

    const now = Date.now();
    // MWF / TTHS quests can only be completed on their scheduled weekdays.
    if (!isScheduledOn(habit.frequency, now)) return null;

    const existingDates = getHabitCompletionDates(habitId);
    const chainSize = getEffectiveChainLength(habit);
    const periodCount = getPeriodCompletionCount(habit.frequency, existingDates, now);

    // Non-chain: Daily/MWF/TTHS once per logical day, Weekly once per week, BiMonthly twice a
    // month. Chain quests allow one completion per stage, in order, until the chain is full.
    if (chainSize) {
      if (periodCount >= chainSize) return null;
    } else if (isPeriodComplete(habit.frequency, existingDates, now)) {
      return null;
    }

    const streakBefore = (
      chainSize
        ? getChainStreak(habit.frequency, existingDates, chainSize, now)
        : getQuestStreak(habit.frequency, existingDates, now)
    ).current;
    const stage = chainSize ? periodCount + 1 : null;
    const chainBonus = chainSize && stage === chainSize ? getFullChainBonus(habit.xpReward) : 0;
    const xpGained = xpForCompletion(habit, streakBefore) + chainBonus;

    const completion: HabitCompletion = {
      id: generateId(),
      habitId,
      completedAt: now,
      xpGained,
      streakAtCompletion: streakBefore + 1,
      // Snapshot quest metadata so history survives later edits or deletion of the quest
      habitName: habit.name,
      difficulty: habit.difficulty,
      stat: habit.stat,
    };
    if (chainSize && stage !== null) {
      completion.chainStage = stage;
      completion.chainSize = chainSize;
      if (chainBonus > 0) completion.chainBonus = chainBonus;
    }

    completions.value.push(completion);

    // Recompute the streak from the updated history so BiMonthly months only count once the
    // 2-completion target is met, chain days only count when every stage is done, and
    // scheduled cadences skip off-days correctly.
    const dates = getHabitCompletionDates(habitId);
    const newStreak = (
      chainSize
        ? getChainStreak(habit.frequency, dates, chainSize, now)
        : getQuestStreak(habit.frequency, dates, now)
    ).current;
    completion.streakAtCompletion = newStreak;

    habit.currentStreak = newStreak;
    habit.longestStreak = Math.max(habit.longestStreak, newStreak);
    habit.lastCompletedAt = now;
    habit.completions = dates;
    habit.updatedAt = now;

    return { xpGained, streak: newStreak };
  }

  /**
   * Removes the most recent completion in the current period (today for daily/scheduled quests,
   * this week for weekly, this month for BiMonthly). Returns the XP awarded for the removed
   * completion so the hunter store can reverse it.
   */
  function uncompleteHabit(habitId: string): { xpLost: number } | null {
    const habit = habits.value.find(h => h.id === habitId);
    if (!habit) return null;

    const now = Date.now();
    const start = getPeriodStartMs(habit.frequency, now);

    // Pick the latest matching completion so BiMonthly undoes one completion at a time.
    let removed: HabitCompletion | null = null;
    for (const completion of completions.value) {
      if (completion.habitId !== habitId || completion.completedAt < start) continue;
      if (!removed || completion.completedAt >= removed.completedAt) removed = completion;
    }
    if (!removed) return null;

    const removedId = removed.id;
    const xpLost = removed.xpGained;
    completions.value = completions.value.filter(c => c.id !== removedId);

    const dates = getHabitCompletionDates(habitId);
    const chainSize = getEffectiveChainLength(habit);
    habit.currentStreak = (
      chainSize
        ? getChainStreak(habit.frequency, dates, chainSize, now)
        : getQuestStreak(habit.frequency, dates, now)
    ).current;
    habit.lastCompletedAt = dates[0] ?? null;
    habit.completions = dates;
    habit.updatedAt = now;

    return { xpLost };
  }

  function isHabitCompletedToday(habitId: string): boolean {
    const now = Date.now();
    const habit = habits.value.find(h => h.id === habitId);
    const start = getPeriodStartMs('Daily', now);
    const todayCount = completions.value.filter(
      c => c.habitId === habitId && c.completedAt >= start,
    ).length;
    const chainSize = habit ? getEffectiveChainLength(habit) : null;
    return chainSize ? todayCount >= chainSize : todayCount > 0;
  }

  function isHabitCompletedThisWeek(habitId: string): boolean {
    const now = new Date(currentTime());
    const start = getPeriodStartMs('Weekly', now);
    return completions.value.some(c => c.habitId === habitId && c.completedAt >= start);
  }

  const habitsByStat = computed(() => {
    const grouped: Record<StatType, Habit[]> = {
      STR: [], AGI: [], INT: [], VIT: [], SENSE: [],
    };
    for (const habit of activeHabits.value) {
      grouped[habit.stat].push(habit);
    }
    return grouped;
  });

  const totalCompletions = computed(() => completions.value.length);
  const todayCompletions = computed(() => {
    const start = getPeriodStartMs('Daily', currentTime());
    return completions.value.filter(c => c.completedAt >= start).length;
  });

  return {
    habits,
    completions,
    activeHabits,
    todayQuests,
    weeklyQuests,
    habitsByStat,
    totalCompletions,
    todayCompletions,
    isLoaded,
    load,
    getPersistedData,
    createHabit,
    updateHabit,
    deleteHabit,
    toggleHabitActive,
    completeHabit,
    uncompleteHabit,
    isHabitCompletedToday,
    isHabitCompletedThisWeek,
    getHabitCompletions,
    getHabitCompletionDates,
  };
});
