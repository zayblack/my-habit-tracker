import type { QuestDifficulty, QuestFrequency, StatType } from '../types';

export interface QuestTemplate {
  id: string;
  name: string;
  description: string;
  difficulty: QuestDifficulty;
  frequency: QuestFrequency;
  stat: StatType;
  category: string;
  tags: string[];
}

export const QUEST_TEMPLATES: QuestTemplate[] = [
  // Physical / Strength
  {
    id: 'morning-pushups',
    name: 'Morning Pushups',
    description: 'Do 20 pushups right after waking up',
    difficulty: 'Easy',
    frequency: 'Daily',
    stat: 'STR',
    category: 'Physical',
    tags: ['strength', 'morning', 'bodyweight'],
  },
  {
    id: 'daily-walk',
    name: 'Daily 30-min Walk',
    description: 'Walk outside for 30 minutes',
    difficulty: 'Easy',
    frequency: 'Daily',
    stat: 'VIT',
    category: 'Physical',
    tags: ['cardio', 'outdoor', 'low-impact'],
  },
  {
    id: 'strength-training',
    name: 'Strength Training 3x/week',
    description: 'Full body weightlifting session',
    difficulty: 'Hard',
    frequency: 'MWF',
    stat: 'STR',
    category: 'Physical',
    tags: ['gym', 'weights', 'muscle'],
  },
  {
    id: 'hiit-workout',
    name: 'HIIT Session',
    description: '20 minutes high-intensity interval training',
    difficulty: 'Hard',
    frequency: 'Weekly',
    stat: 'VIT',
    category: 'Physical',
    tags: ['cardio', 'intense', 'fat-burn'],
  },
  {
    id: 'cardio-tths',
    name: 'Cardio Conditioning',
    description: 'Run, cycle, or swim for 30 minutes',
    difficulty: 'Hard',
    frequency: 'TTHS',
    stat: 'VIT',
    category: 'Physical',
    tags: ['cardio', 'endurance', 'outdoor'],
  },
  {
    id: 'stretching',
    name: 'Daily Stretching',
    description: '10 minutes full body stretching',
    difficulty: 'Easy',
    frequency: 'Daily',
    stat: 'AGI',
    category: 'Physical',
    tags: ['flexibility', 'mobility', 'recovery'],
  },

  // Mental / Intelligence
  {
    id: 'read-30min',
    name: 'Read 30 Minutes',
    description: 'Read a book for 30 minutes',
    difficulty: 'Normal',
    frequency: 'Daily',
    stat: 'INT',
    category: 'Mental',
    tags: ['reading', 'learning', 'knowledge'],
  },
  {
    id: 'learn-language',
    name: 'Language Practice',
    description: '15 minutes language learning (Duolingo, etc.)',
    difficulty: 'Normal',
    frequency: 'Daily',
    stat: 'INT',
    category: 'Mental',
    tags: ['language', 'skill', 'daily'],
  },
  {
    id: 'coding-practice',
    name: 'Code for 1 Hour',
    description: 'Work on a coding project or practice problems',
    difficulty: 'Hard',
    frequency: 'Daily',
    stat: 'INT',
    category: 'Mental',
    tags: ['programming', 'skill', 'career'],
  },
  {
    id: 'journaling',
    name: 'Daily Journaling',
    description: 'Write 3 things you\'re grateful for + reflection',
    difficulty: 'Easy',
    frequency: 'Daily',
    stat: 'INT',
    category: 'Mental',
    tags: ['mindfulness', 'writing', 'gratitude'],
  },
  {
    id: 'deep-work',
    name: 'Deep Work Block',
    description: '2 hours focused work with no distractions',
    difficulty: 'Hard',
    frequency: 'Daily',
    stat: 'INT',
    category: 'Mental',
    tags: ['focus', 'productivity', 'career'],
  },
  {
    id: 'budget-check',
    name: 'Budget Check-In',
    description: 'Review spending and update your budget',
    difficulty: 'Normal',
    frequency: 'BiMonthly',
    stat: 'INT',
    category: 'Mental',
    tags: ['finance', 'planning', 'review'],
  },

  // Mindfulness / Sense
  {
    id: 'meditation',
    name: '10-min Meditation',
    description: 'Mindfulness meditation session',
    difficulty: 'Normal',
    frequency: 'Daily',
    stat: 'SENSE',
    category: 'Mindfulness',
    tags: ['meditation', 'mindfulness', 'calm'],
  },
  {
    id: 'breathing',
    name: 'Box Breathing',
    description: '4-4-4-4 box breathing for 5 minutes',
    difficulty: 'Easy',
    frequency: 'Daily',
    stat: 'SENSE',
    category: 'Mindfulness',
    tags: ['breathing', 'stress-relief', 'quick'],
  },
  {
    id: 'digital-detox',
    name: 'Evening Digital Detox',
    description: 'No screens 1 hour before bed',
    difficulty: 'Normal',
    frequency: 'Daily',
    stat: 'SENSE',
    category: 'Mindfulness',
    tags: ['sleep', 'digital-wellness', 'evening'],
  },
  {
    id: 'weekly-review',
    name: 'Weekly Review',
    description: 'Review goals, plan next week, reflect on progress',
    difficulty: 'Normal',
    frequency: 'Weekly',
    stat: 'SENSE',
    category: 'Mindfulness',
    tags: ['planning', 'reflection', 'goals'],
  },

  // Health / Vitality
  {
    id: 'hydration',
    name: 'Drink 2L Water',
    description: 'Consume 2 liters of water throughout the day',
    difficulty: 'Easy',
    frequency: 'Daily',
    stat: 'VIT',
    category: 'Health',
    tags: ['hydration', 'health', 'easy'],
  },
  {
    id: 'sleep-8h',
    name: '8 Hours Sleep',
    description: 'Get 8 hours of quality sleep',
    difficulty: 'Normal',
    frequency: 'Daily',
    stat: 'VIT',
    category: 'Health',
    tags: ['sleep', 'recovery', 'health'],
  },
  {
    id: 'healthy-meals',
    name: '3 Healthy Meals',
    description: 'Eat 3 nutritious, balanced meals',
    difficulty: 'Normal',
    frequency: 'Daily',
    stat: 'VIT',
    category: 'Health',
    tags: ['nutrition', 'diet', 'health'],
  },
  {
    id: 'no-sugar',
    name: 'No Added Sugar',
    description: 'Avoid all added sugars for the day',
    difficulty: 'Hard',
    frequency: 'Daily',
    stat: 'VIT',
    category: 'Health',
    tags: ['diet', 'discipline', 'health'],
  },

  // Agility / Speed
  {
    id: 'cold-shower',
    name: 'Cold Shower',
    description: 'End shower with 30 seconds cold water',
    difficulty: 'Hard',
    frequency: 'Daily',
    stat: 'AGI',
    category: 'Discipline',
    tags: ['cold-exposure', 'willpower', 'morning'],
  },
  {
    id: 'morning-routine',
    name: 'Morning Routine',
    description: 'Complete your 5-step morning routine',
    difficulty: 'Normal',
    frequency: 'Daily',
    stat: 'AGI',
    category: 'Discipline',
    tags: ['routine', 'habits', 'morning'],
  },
  {
    id: 'plan-day',
    name: 'Plan Your Day',
    description: 'Write top 3 priorities for the day',
    difficulty: 'Easy',
    frequency: 'Daily',
    stat: 'AGI',
    category: 'Discipline',
    tags: ['planning', 'priorities', 'morning'],
  },
  {
    id: 'no-procrastination',
    name: 'Eat the Frog',
    description: 'Complete your hardest task first thing',
    difficulty: 'Hard',
    frequency: 'Daily',
    stat: 'AGI',
    category: 'Discipline',
    tags: ['productivity', 'focus', 'discipline'],
  },
  {
    id: 'deep-clean',
    name: 'Deep Clean',
    description: 'Thoroughly clean one area of your home',
    difficulty: 'Normal',
    frequency: 'BiMonthly',
    stat: 'AGI',
    category: 'Discipline',
    tags: ['home', 'cleaning', 'routine'],
  },
];

export const TEMPLATE_CATEGORIES = [
  'All',
  'Physical',
  'Mental',
  'Mindfulness',
  'Health',
  'Discipline',
];

export function getTemplatesByCategory(category: string): QuestTemplate[] {
  if (category === 'All') return QUEST_TEMPLATES;
  return QUEST_TEMPLATES.filter(t => t.category === category);
}

export function getRandomTemplates(count: number = 3): QuestTemplate[] {
  const shuffled = [...QUEST_TEMPLATES].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}