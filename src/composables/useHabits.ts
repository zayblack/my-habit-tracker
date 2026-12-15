import { ref, computed } from 'vue';
import type { Habit, HabitCompletion } from '../types';
import { DIFFICULTY_XP } from '../types';
import { generateId } from '../utils/dates';
import { calculateStatXpReward } from '../utils/xp';
import { getStreak } from '../utils/dates';

export function useHabits() {
  const habits = ref<Habit[]>([]);
  const completions = ref<HabitCompletion[]>([]);
  const isLoaded = ref(false);

  function getHabitCompletions(habitId: string): HabitCompletion[] {
    return completions.value.filter(c => c.habitId === habitId);
  }

  function getHabitCompletionDates(habitId: string): number[] {
    return getHabitCompletions(habitId).map(c => c.completedAt).sort((a, b) => b - a);
  }

  const activeHabits = computed(() => habits.value.filter(h => h.isActive));

  const todayQuests = computed(() => {
    const today = Date.now();
    return activeHabits.value.map(habit => {
      const habitCompletions = getHabitCompletions(habit.id);
      const completedToday = habitCompletions.some(c => {
        const cDate = new Date(c.completedAt);
        const todayDate = new Date(today);
        return cDate.toDateString() === todayDate.toDateString();
      });
      const { current: streak } = getStreak(getHabitCompletionDates(habit.id));
      
      return {
        habit,
        completedToday,
        streak,
        xpReward: calculateStatXpReward(habit.xpReward, streak),
      };
    });
  });

  const weeklyQuests = computed(() => {
    return activeHabits.value.filter(h => h.frequency === 'Weekly').map(habit => {
      const habitCompletions = getHabitCompletions(habit.id);
      const weekStart = new Date();
      weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1);
      weekStart.setHours(0, 0, 0, 0);
      const completedThisWeek = habitCompletions.some(c => c.completedAt >= weekStart.getTime());
      const { current: streak } = getStreak(getHabitCompletionDates(habit.id));
      
      return {
        habit,
        completedThisWeek,
        streak,
        xpReward: calculateStatXpReward(habit.xpReward, streak),
      };
    });
  });

  function createHabit(data: Omit<Habit, 'id' | 'createdAt' | 'updatedAt' | 'currentStreak' | 'longestStreak' | 'lastCompletedAt' | 'completions'>) {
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
    completions.value = completions.value.filter(c => c.habitId !== id);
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

    const today = Date.now();
    const todayStart = new Date(today);
    todayStart.setHours(0, 0, 0, 0);
    
    // Check if already completed today
    const alreadyCompleted = completions.value.some(c => 
      c.habitId === habitId && c.completedAt >= todayStart.getTime()
    );
    if (alreadyCompleted) return null;

    const completionDates = getHabitCompletionDates(habitId);
    const { current: streak } = getStreak(completionDates);
    const newStreak = streak + 1;
    
    const xpGained = calculateStatXpReward(habit.xpReward, streak);
    
    const completion: HabitCompletion = {
      id: generateId(),
      habitId,
      completedAt: today,
      xpGained,
      streakAtCompletion: newStreak,
    };
    
    completions.value.push(completion);
    
    // Update habit streak
    habit.currentStreak = newStreak;
    habit.longestStreak = Math.max(habit.longestStreak, newStreak);
    habit.lastCompletedAt = today;
    habit.completions.push(today);
    habit.updatedAt = today;
    
    return { xpGained, streak: newStreak };
  }

  function uncompleteHabit(habitId: string) {
    const today = Date.now();
    const todayStart = new Date(today);
    todayStart.setHours(0, 0, 0, 0);
    
    const completionIndex = completions.value.findIndex(c => 
      c.habitId === habitId && c.completedAt >= todayStart.getTime()
    );
    
    if (completionIndex !== -1) {
      completions.value.splice(completionIndex, 1);
      
      const habit = habits.value.find(h => h.id === habitId);
      if (habit) {
        const dates = getHabitCompletionDates(habitId);
        const { current: streak } = getStreak(dates);
        habit.currentStreak = streak;
        habit.lastCompletedAt = dates[0] || null;
        habit.completions = dates;
        habit.updatedAt = Date.now();
      }
    }
  }

  function isHabitCompletedToday(habitId: string): boolean {
    const today = Date.now();
    const todayStart = new Date(today);
    todayStart.setHours(0, 0, 0, 0);
    return completions.value.some(c => c.habitId === habitId && c.completedAt >= todayStart.getTime());
  }

  function isHabitCompletedThisWeek(habitId: string): boolean {
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1);
    weekStart.setHours(0, 0, 0, 0);
    return completions.value.some(c => c.habitId === habitId && c.completedAt >= weekStart.getTime());
  }

  return {
    habits,
    completions,
    activeHabits,
    todayQuests,
    weeklyQuests,
    isLoaded,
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
}