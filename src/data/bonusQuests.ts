import type {
  ChainLength,
  HunterRank,
  QuestDifficulty,
  QuestFrequency,
  StatType,
} from '../types';

export interface BonusQuestRequirements {
  minLevel?: number;
  minRank?: HunterRank;
  /** Minimum allocated value in the quest's focus stat. */
  minStat?: number;
  /** Required completions in the quest's focus stat during the rolling 30-day window. */
  completions30d?: number;
  /** Required best current streak among active quests in the quest's focus stat. */
  bestStreak?: number;
}

export interface BonusQuestTemplate {
  id: string;
  name: string;
  description: string;
  difficulty: QuestDifficulty;
  frequency: QuestFrequency;
  stat: StatType;
  /** Optional chain suggestion applied when the offer is opened in the quest form. */
  suggestedChainLength?: ChainLength | null;
  /** Empty requirements mean the offer unlocks as soon as its category is a focus. */
  requirements: BonusQuestRequirements;
}

/**
 * Bonus quest catalog: three offers per focus category (early, intermediate, advanced).
 * Each offer is tied to its stat category and can only be earned once.
 */
export const BONUS_QUEST_TEMPLATES: BonusQuestTemplate[] = [
  // Strength
  {
    id: 'bonus-str-bodyweight-foundation',
    name: 'Bodyweight Foundation',
    description: 'Complete a 10-minute bodyweight circuit: squats, pushups, and planks.',
    difficulty: 'Easy',
    frequency: 'Daily',
    stat: 'STR',
    requirements: {},
  },
  {
    id: 'bonus-str-progressive-overload',
    name: 'Progressive Overload Session',
    description: 'Train with weights or bodyweight and add one more rep or a little more resistance than last time.',
    difficulty: 'Hard',
    frequency: 'MWF',
    stat: 'STR',
    suggestedChainLength: 2,
    requirements: {
      minLevel: 3,
      minStat: 12,
      completions30d: 5,
      bestStreak: 2,
    },
  },
  {
    id: 'bonus-str-iron-will',
    name: 'Iron Will Challenge',
    description: 'Finish a demanding full-body strength session and track every set.',
    difficulty: 'Hard',
    frequency: 'Daily',
    stat: 'STR',
    suggestedChainLength: 2,
    requirements: {
      minLevel: 8,
      minRank: 'D',
      minStat: 20,
      completions30d: 20,
      bestStreak: 5,
    },
  },

  // Agility
  {
    id: 'bonus-agi-mobility-reset',
    name: 'Mobility Reset',
    description: 'Run through a 5-minute full-body mobility flow to loosen up.',
    difficulty: 'Easy',
    frequency: 'Daily',
    stat: 'AGI',
    requirements: {},
  },
  {
    id: 'bonus-agi-sprint-drill',
    name: 'Sprint & Agility Drill',
    description: 'Complete a short sprint or footwork session with full recovery between rounds.',
    difficulty: 'Hard',
    frequency: 'TTHS',
    stat: 'AGI',
    suggestedChainLength: 2,
    requirements: {
      minLevel: 3,
      minStat: 12,
      completions30d: 5,
      bestStreak: 2,
    },
  },
  {
    id: 'bonus-agi-precision-circuit',
    name: 'Precision Movement Challenge',
    description: 'Practice controlled balance, coordination, or sport-specific footwork.',
    difficulty: 'Hard',
    frequency: 'MWF',
    stat: 'AGI',
    suggestedChainLength: 3,
    requirements: {
      minLevel: 8,
      minRank: 'D',
      minStat: 20,
      completions30d: 20,
      bestStreak: 5,
    },
  },

  // Intelligence
  {
    id: 'bonus-int-read-chapter',
    name: 'Read One Chapter',
    description: 'Read one chapter of a nonfiction book and note the most useful idea.',
    difficulty: 'Easy',
    frequency: 'Daily',
    stat: 'INT',
    requirements: {},
  },
  {
    id: 'bonus-int-deep-study',
    name: 'Deep Study Block',
    description: 'Spend two distraction-free blocks studying a subject you want to master.',
    difficulty: 'Normal',
    frequency: 'Daily',
    stat: 'INT',
    suggestedChainLength: 2,
    requirements: {
      minLevel: 3,
      minStat: 12,
      completions30d: 5,
      bestStreak: 2,
    },
  },
  {
    id: 'bonus-int-master-skill',
    name: 'Master a New Skill',
    description: 'Break a new skill into three focused practice steps and complete them in order.',
    difficulty: 'Hard',
    frequency: 'Daily',
    stat: 'INT',
    suggestedChainLength: 3,
    requirements: {
      minLevel: 8,
      minRank: 'D',
      minStat: 20,
      completions30d: 20,
      bestStreak: 5,
    },
  },

  // Vitality
  {
    id: 'bonus-vit-hydration-reset',
    name: 'Hydration Reset',
    description: 'Drink a full glass of water after waking and keep water nearby all day.',
    difficulty: 'Easy',
    frequency: 'Daily',
    stat: 'VIT',
    requirements: {},
  },
  {
    id: 'bonus-vit-sleep-discipline',
    name: 'Sleep Discipline',
    description: 'Set a fixed bedtime and start winding down 30 minutes before it.',
    difficulty: 'Normal',
    frequency: 'Daily',
    stat: 'VIT',
    suggestedChainLength: 2,
    requirements: {
      minLevel: 3,
      minStat: 12,
      completions30d: 5,
      bestStreak: 2,
    },
  },
  {
    id: 'bonus-vit-endurance-builder',
    name: 'Endurance Builder',
    description: 'Complete a sustained cardio session at a steady, challenging pace.',
    difficulty: 'Hard',
    frequency: 'TTHS',
    stat: 'VIT',
    suggestedChainLength: 2,
    requirements: {
      minLevel: 8,
      minRank: 'D',
      minStat: 20,
      completions30d: 20,
      bestStreak: 5,
    },
  },

  // Sense
  {
    id: 'bonus-sense-grounding',
    name: 'Two-Minute Grounding',
    description: 'Pause and notice five things you can see, four you can feel, and three you can hear.',
    difficulty: 'Easy',
    frequency: 'Daily',
    stat: 'SENSE',
    requirements: {},
  },
  {
    id: 'bonus-sense-mindful-focus',
    name: 'Mindful Focus Session',
    description: 'Practice two short sessions of breath awareness or body scanning.',
    difficulty: 'Normal',
    frequency: 'Daily',
    stat: 'SENSE',
    suggestedChainLength: 2,
    requirements: {
      minLevel: 3,
      minStat: 12,
      completions30d: 5,
      bestStreak: 2,
    },
  },
  {
    id: 'bonus-sense-mastery',
    name: 'Sensory Mastery Challenge',
    description: 'Complete a longer mindfulness or observation exercise without distractions.',
    difficulty: 'Hard',
    frequency: 'Daily',
    stat: 'SENSE',
    suggestedChainLength: 2,
    requirements: {
      minLevel: 8,
      minRank: 'D',
      minStat: 20,
      completions30d: 20,
      bestStreak: 5,
    },
  },
];
