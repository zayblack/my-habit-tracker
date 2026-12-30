import type { Habit, HabitCompletion, QuestDifficulty, StatType } from '../types';

export interface CompletionMeta {
  name: string;
  difficulty?: QuestDifficulty;
  stat?: StatType;
}

/**
 * Resolves quest metadata for a completion, preferring the live quest (so edits show up)
 * and falling back to the snapshot recorded at completion time (so deleted quests keep history).
 */
export function getCompletionMeta(completion: HabitCompletion, habits: Habit[]): CompletionMeta {
  const habit = habits.find(h => h.id === completion.habitId);
  return {
    name: habit?.name ?? completion.habitName ?? 'Unknown',
    difficulty: habit?.difficulty ?? completion.difficulty,
    stat: habit?.stat ?? completion.stat,
  };
}
