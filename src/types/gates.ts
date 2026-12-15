import type { HunterRank, QuestDifficulty, StatType } from './index';

export type GateType = 'daily' | 'weekly' | 'special' | 'boss';
export type GateDifficulty = 'Normal' | 'Hard' | 'Nightmare';
export type GateObjectiveType = 'complete_quests' | 'earn_xp' | 'maintain_streak' | 'specific_quest' | 'complete_difficulty' | 'earn_stat_xp';
export type GateRewardType = 'xp' | 'stat_points' | 'gate_key' | 'shadow_fragment' | 'cosmetic' | 'streak_freeze' | 'xp_potion';

export interface GateObjective {
  id: string;
  type: GateObjectiveType;
  target: number;
  current: number;
  description: string;
  questId?: string;
  difficulty?: QuestDifficulty;
  stat?: StatType;
}

export interface GateReward {
  type: GateRewardType;
  amount: number;
  description: string;
  itemId?: string;
}

export interface GateRequirement {
  minLevel?: number;
  minRank?: HunterRank;
  requiredStats?: Partial<Record<StatType, number>>;
  requiredQuests?: string[];
  keyItems?: string[];
}

export interface Gate {
  id: string;
  name: string;
  description: string;
  type: GateType;
  difficulty: GateDifficulty;
  objectives: GateObjective[];
  rewards: GateReward[];
  requirements: GateRequirement;
  timeLimit: number; // ms
  cooldown: number; // ms
  spawnedAt: number;
  expiresAt: number;
  completedAt: number | null;
  claimedAt: number | null;
  isActive: boolean;
  // Visual
  icon: string;
  color: string;
  backgroundPattern?: string;
}

export interface GateProgress {
  gateId: string;
  objectives: GateObjective[];
  startedAt: number;
  lastUpdated: number;
}

export interface GateKey {
  id: string;
  name: string;
  description: string;
  gateType: GateType;
  rarity: 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary';
  obtainedAt: number;
  usedAt: number | null;
}

// Gate Templates for Generation
export const GATE_TEMPLATES: Omit<Gate, 'id' | 'spawnedAt' | 'expiresAt' | 'completedAt' | 'claimedAt' | 'isActive' | 'objectives'>[] = [
  // Daily Gates
  {
    name: "Morning Training",
    description: "Complete your daily regimen before noon",
    type: 'daily',
    difficulty: 'Normal',
    requirements: { minLevel: 1 },
    rewards: [
      { type: 'xp', amount: 200, description: '200 XP' },
      { type: 'gate_key', amount: 1, description: '1 Gate Key Fragment' },
    ],
    cooldown: 86400000,
    timeLimit: 43200000, // 12 hours
    icon: '🌅',
    color: '#f59e0b',
  },
  {
    name: "Evening Patrol",
    description: "Complete 3 quests after 6 PM",
    type: 'daily',
    difficulty: 'Normal',
    requirements: { minLevel: 3 },
    rewards: [
      { type: 'xp', amount: 300, description: '300 XP' },
      { type: 'stat_points', amount: 1, description: '1 Stat Point' },
    ],
    cooldown: 86400000,
    timeLimit: 28800000, // 8 hours
    icon: '🌙',
    color: '#3b82f6',
  },
  {
    name: "Shadow Hunt",
    description: "Defeat a Hard or S-Rank quest",
    type: 'daily',
    difficulty: 'Hard',
    requirements: { minLevel: 5, requiredStats: { STR: 15 } },
    rewards: [
      { type: 'xp', amount: 500, description: '500 XP' },
      { type: 'shadow_fragment', amount: 1, description: '1 Shadow Fragment' },
    ],
    cooldown: 86400000,
    timeLimit: 86400000, // 24 hours
    icon: '👻',
    color: '#dc143c',
  },
  {
    name: "Stat Mastery",
    description: "Earn 100 XP in a single stat today",
    type: 'daily',
    difficulty: 'Normal',
    requirements: { minLevel: 10 },
    rewards: [
      { type: 'xp', amount: 250, description: '250 XP' },
      { type: 'stat_points', amount: 2, description: '2 Stat Points' },
    ],
    cooldown: 86400000,
    timeLimit: 86400000,
    icon: '📊',
    color: '#a855f7',
  },

  // Weekly Gates
  {
    name: "Weekly Trial",
    description: "Complete 20 quests this week",
    type: 'weekly',
    difficulty: 'Normal',
    requirements: { minLevel: 5 },
    rewards: [
      { type: 'xp', amount: 1000, description: '1,000 XP' },
      { type: 'gate_key', amount: 1, description: '1 Gate Key' },
      { type: 'stat_points', amount: 3, description: '3 Stat Points' },
    ],
    cooldown: 604800000,
    timeLimit: 604800000,
    icon: '🏆',
    color: '#ffd700',
  },
  {
    name: "Dungeon Delver",
    description: "Complete 5 Hard or S-Rank quests",
    type: 'weekly',
    difficulty: 'Hard',
    requirements: { minLevel: 10, requiredStats: { STR: 20, AGI: 15 } },
    rewards: [
      { type: 'xp', amount: 2000, description: '2,000 XP' },
      { type: 'shadow_fragment', amount: 3, description: '3 Shadow Fragments' },
      { type: 'xp_potion', amount: 1, description: '1 XP Potion' },
    ],
    cooldown: 604800000,
    timeLimit: 604800000,
    icon: '🏰',
    color: '#dc143c',
  },
  {
    name: "Stat Specialist",
    description: "Earn 500 XP in each stat this week",
    type: 'weekly',
    difficulty: 'Hard',
    requirements: { minLevel: 15, requiredStats: { INT: 25, SENSE: 20 } },
    rewards: [
      { type: 'xp', amount: 3000, description: '3,000 XP' },
      { type: 'stat_points', amount: 5, description: '5 Stat Points' },
      { type: 'cosmetic', amount: 1, description: 'Title: "Polymath"' },
    ],
    cooldown: 604800000,
    timeLimit: 604800000,
    icon: '🧠',
    color: '#3b82f6',
  },

  // Special Gates
  {
    name: "Gate of Trials",
    description: "A mysterious gate appears... Complete 50 quests in 3 days",
    type: 'special',
    difficulty: 'Nightmare',
    requirements: { minLevel: 20, minRank: 'C' },
    rewards: [
      { type: 'xp', amount: 10000, description: '10,000 XP' },
      { type: 'gate_key', amount: 5, description: '5 Gate Keys' },
      { type: 'shadow_fragment', amount: 10, description: '10 Shadow Fragments' },
      { type: 'cosmetic', amount: 1, description: 'Title: "Gate Walker"' },
    ],
    cooldown: 2592000000, // 30 days
    timeLimit: 259200000, // 3 days
    icon: '🌀',
    color: '#a855f7',
  },
  {
    name: "Shadow Monarch's Call",
    description: "Extract 5 shadows in 7 days",
    type: 'special',
    difficulty: 'Nightmare',
    requirements: { minLevel: 25, minRank: 'B' },
    rewards: [
      { type: 'xp', amount: 15000, description: '15,000 XP' },
      { type: 'shadow_fragment', amount: 20, description: '20 Shadow Fragments' },
      { type: 'cosmetic', amount: 1, description: 'Title: "Monarch\'s Chosen"' },
    ],
    cooldown: 2592000000,
    timeLimit: 604800000,
    icon: '👑',
    color: '#dc143c',
  },

  // Boss Gates
  {
    name: "Ant King's Lair",
    description: "The ultimate challenge. Complete 100 quests in 7 days.",
    type: 'boss',
    difficulty: 'Nightmare',
    requirements: { minLevel: 50, minRank: 'A' },
    rewards: [
      { type: 'xp', amount: 50000, description: '50,000 XP' },
      { type: 'stat_points', amount: 20, description: '20 Stat Points' },
      { type: 'shadow_fragment', amount: 50, description: '50 Shadow Fragments' },
      { type: 'cosmetic', amount: 1, description: 'Title: "Ant King Slayer"' },
      { type: 'gate_key', amount: 10, description: '10 Gate Keys' },
    ],
    cooldown: 7776000000, // 90 days
    timeLimit: 604800000,
    icon: '🐜',
    color: '#000000',
  },
];

// Objective Generators
export function generateObjectives(gate: Partial<Gate>): GateObjective[] {
  const objectives: GateObjective[] = [];
  
  switch (gate.type) {
    case 'daily':
      objectives.push(
        { id: 'obj_1', type: 'complete_quests', target: 3, current: 0, description: 'Complete 3 quests today' },
        { id: 'obj_2', type: 'earn_xp', target: 100, current: 0, description: 'Earn 100 XP' },
      );
      break;
    case 'weekly':
      objectives.push(
        { id: 'obj_1', type: 'complete_quests', target: 20, current: 0, description: 'Complete 20 quests this week' },
        { id: 'obj_2', type: 'earn_xp', target: 1000, current: 0, description: 'Earn 1,000 XP this week' },
        { id: 'obj_3', type: 'maintain_streak', target: 7, current: 0, description: 'Maintain a 7-day streak on any quest' },
      );
      break;
    case 'special':
      objectives.push(
        { id: 'obj_1', type: 'complete_quests', target: 50, current: 0, description: 'Complete 50 quests' },
        { id: 'obj_2', type: 'earn_xp', target: 5000, current: 0, description: 'Earn 5,000 XP' },
      );
      break;
    case 'boss':
      objectives.push(
        { id: 'obj_1', type: 'complete_quests', target: 100, current: 0, description: 'Complete 100 quests' },
        { id: 'obj_2', type: 'earn_xp', target: 20000, current: 0, description: 'Earn 20,000 XP' },
        { id: 'obj_3', type: 'complete_difficulty', target: 10, current: 0, description: 'Complete 10 Hard/S-Rank quests', difficulty: 'Hard' },
      );
      break;
  }
  
  return objectives;
}

export function getDifficultyColor(difficulty: GateDifficulty): string {
  const colors: Record<GateDifficulty, string> = {
    Normal: '#22c55e',
    Hard: '#f59e0b',
    Nightmare: '#dc143c',
  };
  return colors[difficulty];
}

export function getTypeIcon(type: GateType): string {
  const icons: Record<GateType, string> = {
    daily: '📅',
    weekly: '📆',
    special: '✨',
    boss: '👑',
  };
  return icons[type];
}