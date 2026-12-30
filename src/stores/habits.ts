import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { Habit, HabitCompletion, StatType } from '../types';
import { DIFFICULTY_XP } from '../types';
import { generateId } from '../utils/dates';
import { calculateStatXpReward } from '../utils/xp';
import { getStreak, getWeekStreak, startOfDay, startOfWeek } from '../utils/dates';
import { applyShadowXpBonus } from '../utils/shadows';
import { currentTime } from '../composables/useClock';
import { useShadowsStore } from './shadows';

/** Start of the current completion period: today for daily quests, this week (Mon) for weekly quests. */
function periodStart(frequency: Habit['frequency'], now: number = Date.now()): number {
  const date = new Date(now);
  return (frequency === 'Weekly' ? startOfWeek(date) : startOfDay(date)).getTime();
}

function currentStreakFor(habit: Habit, dates: number[]): number {
  return (habit.frequency === 'Weekly' ? getWeekStreak(dates) : getStreak(dates)).current;
}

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

  const todayQuests = computed(() => {
    const todayStart = startOfDay(new Date(currentTime())).getTime();
    return activeHabits.value.filter(h => h.frequency === 'Daily').map(habit => {
      const completedToday = getHabitCompletions(habit.id).some(c => c.completedAt >= todayStart);
      const dates = getHabitCompletionDates(habit.id);
      const { current: streak } = getStreak(dates);
      // XP reward shown is always what completing *now* would award (streak before this completion)
      const rewardStreak = completedToday ? Math.max(streak - 1, 0) : streak;

      return {
        habit,
        completedToday,
        streak,
        xpReward: xpForCompletion(habit, rewardStreak),
      };
    });
  });

  const weeklyQuests = computed(() => {
    const weekStart = startOfWeek(new Date(currentTime())).getTime();
    return activeHabits.value.filter(h => h.frequency === 'Weekly').map(habit => {
      const completedThisWeek = getHabitCompletions(habit.id).some(c => c.completedAt >= weekStart);
      const dates = getHabitCompletionDates(habit.id);
      const { current: streak } = getWeekStreak(dates);
      const rewardStreak = completedThisWeek ? Math.max(streak - 1, 0) : streak;

      return {
        habit,
        completedThisWeek,
        streak,
        xpReward: xpForCompletion(habit, rewardStreak),
      };
    });
  });

  function createHabit(data: Omit<Habit, 'id' | 'createdAt' | 'updatedAt' | 'currentStreak' | 'longestStreak' | 'lastCompletedAt' | 'completions' | 'xpReward' | 'isActive'>) {
    const now = Date.now();
    const habit: Habit = {
      ...data,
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
      habits.value[index] = { ...habits.value[index], ...updates, updatedAt: Date.now() };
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
    const start = periodStart(habit.frequency, now);

    // Daily: once per day. Weekly: once per calendar week.
    const alreadyCompleted = completions.value.some(c =>
      c.habitId === habitId && c.completedAt >= start
    );
    if (alreadyCompleted) return null;

    const completionDates = getHabitCompletionDates(habitId);
    const streak = currentStreakFor(habit, completionDates);
    const newStreak = streak + 1;

    const xpGained = xpForCompletion(habit, streak);

    const completion: HabitCompletion = {
      id: generateId(),
      habitId,
      completedAt: now,
      xpGained,
      streakAtCompletion: newStreak,
      // Snapshot quest metadata so history survives later edits or deletion of the quest
      habitName: habit.name,
      difficulty: habit.difficulty,
      stat: habit.stat,
    };

    completions.value.push(completion);

    // Update habit streak
    habit.currentStreak = newStreak;
    habit.longestStreak = Math.max(habit.longestStreak, newStreak);
    habit.lastCompletedAt = now;
    habit.completions.push(now);
    habit.updatedAt = now;

    return { xpGained, streak: newStreak };
  }

  /**
   * Removes the current period's completion (today for daily, this week for weekly).
   * Returns the XP that was awarded for the removed completion(s) so the hunter store can reverse it.
   */
  function uncompleteHabit(habitId: string): { xpLost: number } | null {
    const habit = habits.value.find(h => h.id === habitId);
    if (!habit) return null;

    const now = Date.now();
    const start = periodStart(habit.frequency, now);
    const removed = completions.value.filter(c => c.habitId === habitId && c.completedAt >= start);
    if (removed.length === 0) return null;

    const removedIds = new Set(removed.map(c => c.id));
    completions.value = completions.value.filter(c => !removedIds.has(c.id));

    const xpLost = removed.reduce((sum, c) => sum + c.xpGained, 0);

    const dates = getHabitCompletionDates(habitId);
    habit.currentStreak = currentStreakFor(habit, dates);
    habit.lastCompletedAt = dates[0] ?? null;
    habit.completions = dates;
    habit.updatedAt = now;

    return { xpLost };
  }

  function isHabitCompletedToday(habitId: string): boolean {
    const todayStart = startOfDay(new Date(currentTime())).getTime();
    return completions.value.some(c => c.habitId === habitId && c.completedAt >= todayStart);
  }

  function isHabitCompletedThisWeek(habitId: string): boolean {
    const weekStart = startOfWeek(new Date(currentTime())).getTime();
    return completions.value.some(c => c.habitId === habitId && c.completedAt >= weekStart);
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
    const todayStart = startOfDay(new Date(currentTime())).getTime();
    return completions.value.filter(c => c.completedAt >= todayStart).length;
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