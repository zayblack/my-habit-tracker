export type HunterRank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';

export type StatType = 'STR' | 'AGI' | 'INT' | 'VIT' | 'SENSE';

export type QuestDifficulty = 'Easy' | 'Normal' | 'Hard' | 'S-Rank';

export type QuestFrequency = 'Daily' | 'Weekly';

export interface HunterStats {
  STR: number;
  AGI: number;
  INT: number;
  VIT: number;
  SENSE: number;
}

export interface Habit {
  id: string;
  name: string;
  description: string;
  difficulty: QuestDifficulty;
  frequency: QuestFrequency;
  stat: StatType;
  xpReward: number;
  createdAt: number;
  updatedAt: number;
  isActive: boolean;
  // Runtime fields
  currentStreak: number;
  longestStreak: number;
  lastCompletedAt: number | null;
  completions: number[];
}

export interface HabitCompletion {
  id: string;
  habitId: string;
  completedAt: number;
  xpGained: number;
  streakAtCompletion: number;
}

export interface Shadow {
  id: string;
  habitId: string;
  habitName: string;
  stat: StatType;
  level: number;
  totalCompletions: number;
  extractedAt: number;
  // Visual
  rank: HunterRank;
}

export interface HunterState {
  level: number;
  xp: number;
  totalXp: number;
  rank: HunterRank;
  stats: HunterStats;
  statPoints: number; // Unallocated points from leveling
}

export interface SystemNotification {
  id: string;
  type: 'quest_complete' | 'level_up' | 'rank_up' | 'stat_up' | 'shadow_extracted' | 'skill_unlock';
  title: string;
  message: string;
  timestamp: number;
  read: boolean;
  // Extra data
  data?: Record<string, unknown>;
}

export const RANK_ORDER: HunterRank[] = ['E', 'D', 'C', 'B', 'A', 'S'];

export const RANK_THRESHOLDS: Record<HunterRank, number> = {
  E: 0,
  D: 500,
  C: 2000,
  B: 5000,
  A: 15000,
  S: 50000,
};

export const DIFFICULTY_XP: Record<QuestDifficulty, number> = {
  Easy: 10,
  Normal: 25,
  Hard: 50,
  'S-Rank': 100,
};

export const DIFFICULTY_COLORS: Record<QuestDifficulty, string> = {
  Easy: '#22c55e',
  Normal: '#00d4ff',
  Hard: '#f59e0b',
  'S-Rank': '#dc143c',
};

export const STAT_COLORS: Record<StatType, string> = {
  STR: '#ef4444',
  AGI: '#22c55e',
  INT: '#3b82f6',
  VIT: '#f59e0b',
  SENSE: '#a855f7',
};

export const STAT_LABELS: Record<StatType, string> = {
  STR: 'Strength',
  AGI: 'Agility',
  INT: 'Intelligence',
  VIT: 'Vitality',
  SENSE: 'Sense',
};

export const STAT_ICONS: Record<StatType, string> = {
  STR: '💪',
  AGI: '⚡',
  INT: '🧠',
  VIT: '❤️',
  SENSE: '👁️',
};