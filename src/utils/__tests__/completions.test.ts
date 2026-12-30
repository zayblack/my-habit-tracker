import { describe, expect, it } from 'vitest';
import { getCompletionMeta } from '../completions';
import type { Habit, HabitCompletion } from '../../types';

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'habit-1',
    name: 'Morning Run',
    description: '',
    difficulty: 'Normal',
    frequency: 'Daily',
    stat: 'STR',
    xpReward: 25,
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
    isActive: true,
    currentStreak: 3,
    longestStreak: 3,
    lastCompletedAt: null,
    completions: [],
    ...overrides,
  };
}

function makeCompletion(overrides: Partial<HabitCompletion> = {}): HabitCompletion {
  return {
    id: 'completion-1',
    habitId: 'habit-1',
    completedAt: 1_700_000_000_000,
    xpGained: 25,
    streakAtCompletion: 1,
    habitName: 'Morning Run',
    difficulty: 'Normal',
    stat: 'STR',
    ...overrides,
  };
}

describe('getCompletionMeta', () => {
  it('prefers the live quest so renames and edits show up in history', () => {
    const habit = makeHabit({ name: 'Evening Run', difficulty: 'Hard', stat: 'AGI' });
    const completion = makeCompletion({ habitName: 'Morning Run', difficulty: 'Easy', stat: 'VIT' });

    expect(getCompletionMeta(completion, [habit])).toEqual({
      name: 'Evening Run',
      difficulty: 'Hard',
      stat: 'AGI',
    });
  });

  it('falls back to the completion snapshot when the quest was deleted', () => {
    const completion = makeCompletion({ habitName: 'Study', difficulty: 'S-Rank', stat: 'INT' });
    expect(getCompletionMeta(completion, [])).toEqual({
      name: 'Study',
      difficulty: 'S-Rank',
      stat: 'INT',
    });
  });

  it('handles legacy completions without snapshots', () => {
    const legacy: HabitCompletion = {
      id: 'old',
      habitId: 'missing',
      completedAt: 1_700_000_000_000,
      xpGained: 10,
      streakAtCompletion: 1,
    };
    expect(getCompletionMeta(legacy, [])).toEqual({
      name: 'Unknown',
      difficulty: undefined,
      stat: undefined,
    });
  });

  it('only falls back for missing snapshot fields', () => {
    const completion = makeCompletion({ habitName: 'Old Name' });
    delete completion.difficulty;
    delete completion.stat;

    expect(getCompletionMeta(completion, [])).toEqual({
      name: 'Old Name',
      difficulty: undefined,
      stat: undefined,
    });
  });
});
