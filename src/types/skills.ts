// Type definitions for Skills system

export type SkillBranch = 'STR' | 'AGI' | 'INT' | 'VIT' | 'SENSE';
export type SkillTier = 1 | 2 | 3 | 4;

export interface SkillEffect {
  type: 'xp_multiplier' | 'stat_bonus' | 'streak_freeze' | 'gate_key_chance' | 'xp_bonus' | 'streak_bonus' | 'completion_bonus' | 'shadow_bonus' | 'custom';
  value: number;
  condition?: string; // e.g., 'physical_quests', 'mental_quests', 'low_hp', 's_rank'
  duration?: number; // ms for temporary effects
}

export interface Skill {
  id: string;
  name: string;
  description: string;
  branch: SkillBranch;
  tier: SkillTier;
  position: { x: number; y: number }; // For tree visualization
  prerequisites: string[]; // Skill IDs required
  cost: number; // Skill points required
  effects: SkillEffect[];
  icon: string;
  maxRank: number; // For multi-rank skills (usually 1)
  unlockedAt?: number;
}

export interface SkillTreeState {
  unlockedSkills: string[]; // Skill IDs
  allocatedPoints: number;
  availablePoints: number;
}

export const SKILL_TREE: Skill[] = [
  // ============ STR BRANCH ============
  {
    id: 'iron_will',
    name: "Iron Will",
    description: "Physical quests grant 5% more XP",
    branch: 'STR',
    tier: 1,
    position: { x: 0, y: 0 },
    prerequisites: [],
    cost: 1,
    effects: [{ type: 'xp_multiplier', value: 0.05, condition: 'physical_quests' }],
    icon: '🛡️',
    maxRank: 1,
  },
  {
    id: 'body_hardening',
    name: "Body Hardening",
    description: "Permanently gain +2 VIT",
    branch: 'STR',
    tier: 1,
    position: { x: -1, y: 0 },
    prerequisites: [],
    cost: 1,
    effects: [{ type: 'stat_bonus', value: 2, condition: 'VIT' }],
    icon: '💪',
    maxRank: 1,
  },
  {
    id: 'crushing_blow',
    name: "Crushing Blow",
    description: "S-Rank quests grant 10% more XP",
    branch: 'STR',
    tier: 1,
    position: { x: 1, y: 0 },
    prerequisites: [],
    cost: 1,
    effects: [{ type: 'xp_multiplier', value: 0.10, condition: 's_rank' }],
    icon: '🔨',
    maxRank: 1,
  },

  {
    id: 'juggernaut',
    name: "Juggernaut",
    description: "Once per week, a missed daily quest won't break your streak",
    branch: 'STR',
    tier: 2,
    position: { x: -1, y: 1 },
    prerequisites: ['body_hardening'],
    cost: 2,
    effects: [{ type: 'streak_freeze', value: 1, condition: 'weekly' }],
    icon: '🏰',
    maxRank: 1,
  },
  {
    id: 'berserker',
    name: "Berserker",
    description: "When below 3-day streak, gain 20% more XP from all quests",
    branch: 'STR',
    tier: 2,
    position: { x: 0, y: 1 },
    prerequisites: ['iron_will'],
    cost: 2,
    effects: [{ type: 'xp_multiplier', value: 0.20, condition: 'low_streak' }],
    icon: '⚔️',
    maxRank: 1,
  },
  {
    id: 'titan_grip',
    name: "Titan's Grip",
    description: "Hard and S-Rank quests count as one difficulty lower for streak purposes",
    branch: 'STR',
    tier: 2,
    position: { x: 1, y: 1 },
    prerequisites: ['crushing_blow'],
    cost: 2,
    effects: [{ type: 'custom', value: 1, condition: 'difficulty_reduction' }],
    icon: '🤲',
    maxRank: 1,
  },

  {
    id: 'unstoppable_force',
    name: "Unstoppable Force",
    description: "Streak freezes recharge twice as fast (2 per week)",
    branch: 'STR',
    tier: 3,
    position: { x: -1, y: 2 },
    prerequisites: ['juggernaut'],
    cost: 3,
    effects: [{ type: 'streak_freeze', value: 1, condition: 'recharge_rate' }],
    icon: '🌪️',
    maxRank: 1,
  },
  {
    id: 'world_breaker',
    name: "World Breaker",
    description: "Completing any quest has 10% chance to auto-complete a random easy quest",
    branch: 'STR',
    tier: 3,
    position: { x: 0, y: 2 },
    prerequisites: ['berserker', 'titan_grip'],
    cost: 3,
    effects: [{ type: 'custom', value: 0.10, condition: 'auto_complete' }],
    icon: '🌍',
    maxRank: 1,
  },
  {
    id: 'mountain_soul',
    name: "Mountain Soul",
    description: "Permanently gain +5 STR and +3 VIT",
    branch: 'STR',
    tier: 3,
    position: { x: 1, y: 2 },
    prerequisites: ['titan_grip'],
    cost: 3,
    effects: [
      { type: 'stat_bonus', value: 5, condition: 'STR' },
      { type: 'stat_bonus', value: 3, condition: 'VIT' },
    ],
    icon: '⛰️',
    maxRank: 1,
  },

  {
    id: 'str_ultimate',
    name: "Monarch of Strength",
    description: "All physical quests grant double XP. Streaks can never be broken.",
    branch: 'STR',
    tier: 4,
    position: { x: 0, y: 3 },
    prerequisites: ['unstoppable_force', 'world_breaker', 'mountain_soul'],
    cost: 5,
    effects: [
      { type: 'xp_multiplier', value: 1.0, condition: 'physical_quests' },
      { type: 'custom', value: 1, condition: 'immortal_streak' },
    ],
    icon: '👑',
    maxRank: 1,
  },

  // ============ AGI BRANCH ============
  {
    id: 'swift_strike',
    name: "Swift Strike",
    description: "Complete a quest within 1 hour of its availability for 15% bonus XP",
    branch: 'AGI',
    tier: 1,
    position: { x: 0, y: 0 },
    prerequisites: [],
    cost: 1,
    effects: [{ type: 'xp_bonus', value: 0.15, condition: 'early_completion' }],
    icon: '⚡',
    maxRank: 1,
  },
  {
    id: 'light_footwork',
    name: "Light Footwork",
    description: "Permanently gain +2 AGI",
    branch: 'AGI',
    tier: 1,
    position: { x: -1, y: 0 },
    prerequisites: [],
    cost: 1,
    effects: [{ type: 'stat_bonus', value: 2, condition: 'AGI' }],
    icon: '👟',
    maxRank: 1,
  },
  {
    id: 'shadow_step',
    name: "Shadow Step",
    description: "Weekly quests can be completed 1 day early",
    branch: 'AGI',
    tier: 1,
    position: { x: 1, y: 0 },
    prerequisites: [],
    cost: 1,
    effects: [{ type: 'custom', value: 1, condition: 'early_weekly' }],
    icon: '👻',
    maxRank: 1,
  },

  {
    id: 'afterimage',
    name: "Afterimage",
    description: "20% chance to not consume a streak freeze when used",
    branch: 'AGI',
    tier: 2,
    position: { x: -1, y: 1 },
    prerequisites: ['light_footwork'],
    cost: 2,
    effects: [{ type: 'streak_freeze', value: 0.20, condition: 'preserve' }],
    icon: '💨',
    maxRank: 1,
  },
  {
    id: 'quick_draw',
    name: "Quick Draw",
    description: "First quest completed each day grants 25% bonus XP",
    branch: 'AGI',
    tier: 2,
    position: { x: 0, y: 1 },
    prerequisites: ['swift_strike'],
    cost: 2,
    effects: [{ type: 'xp_bonus', value: 0.25, condition: 'first_daily' }],
    icon: '🎯',
    maxRank: 1,
  },
  {
    id: 'phantom_dash',
    name: "Phantom Dash",
    description: "Can swap one active quest per day without penalty",
    branch: 'AGI',
    tier: 2,
    position: { x: 1, y: 1 },
    prerequisites: ['shadow_step'],
    cost: 2,
    effects: [{ type: 'custom', value: 1, condition: 'quest_swap' }],
    icon: '🔄',
    maxRank: 1,
  },

  {
    id: 'time_dilation',
    name: "Time Dilation",
    description: "Early completion window extended to 3 hours",
    branch: 'AGI',
    tier: 3,
    position: { x: -1, y: 2 },
    prerequisites: ['afterimage'],
    cost: 3,
    effects: [{ type: 'custom', value: 3, condition: 'early_window' }],
    icon: '⏳',
    maxRank: 1,
  },
  {
    id: 'blink',
    name: "Blink",
    description: "Once per week, instantly complete any daily quest",
    branch: 'AGI',
    tier: 3,
    position: { x: 0, y: 2 },
    prerequisites: ['quick_draw'],
    cost: 3,
    effects: [{ type: 'custom', value: 1, condition: 'instant_complete' }],
    icon: '✨',
    maxRank: 1,
  },
  {
    id: 'void_walker',
    name: "Void Walker",
    description: "Permanently gain +5 AGI and +3 SENSE",
    branch: 'AGI',
    tier: 3,
    position: { x: 1, y: 2 },
    prerequisites: ['phantom_dash'],
    cost: 3,
    effects: [
      { type: 'stat_bonus', value: 5, condition: 'AGI' },
      { type: 'stat_bonus', value: 3, condition: 'SENSE' },
    ],
    icon: '🕳️',
    maxRank: 1,
  },

  {
    id: 'agi_ultimate',
    name: "Monarch of Speed",
    description: "All quests grant 50% more XP. Weekly quests count as daily.",
    branch: 'AGI',
    tier: 4,
    position: { x: 0, y: 3 },
    prerequisites: ['time_dilation', 'blink', 'void_walker'],
    cost: 5,
    effects: [
      { type: 'xp_multiplier', value: 0.50, condition: 'all' },
      { type: 'custom', value: 1, condition: 'weekly_as_daily' },
    ],
    icon: '👑',
    maxRank: 1,
  },

  // ============ INT BRANCH ============
  {
    id: 'scholars_insight',
    name: "Scholar's Insight",
    description: "Mental quests grant 10% more XP",
    branch: 'INT',
    tier: 1,
    position: { x: 0, y: 0 },
    prerequisites: [],
    cost: 1,
    effects: [{ type: 'xp_multiplier', value: 0.10, condition: 'mental_quests' }],
    icon: '📚',
    maxRank: 1,
  },
  {
    id: 'expanded_mind',
    name: "Expanded Mind",
    description: "Permanently gain +2 INT",
    branch: 'INT',
    tier: 1,
    position: { x: -1, y: 0 },
    prerequisites: [],
    cost: 1,
    effects: [{ type: 'stat_bonus', value: 2, condition: 'INT' }],
    icon: '🧠',
    maxRank: 1,
  },
  {
    id: 'pattern_recognition',
    name: "Pattern Recognition",
    description: "See tomorrow's quest XP rewards tonight",
    branch: 'INT',
    tier: 1,
    position: { x: 1, y: 0 },
    prerequisites: [],
    cost: 1,
    effects: [{ type: 'custom', value: 1, condition: 'preview_tomorrow' }],
    icon: '🔮',
    maxRank: 1,
  },

  {
    id: 'deep_analysis',
    name: "Deep Analysis",
    description: "Completing the same quest 7 days in a row grants a permanent +5% XP bonus for that quest",
    branch: 'INT',
    tier: 2,
    position: { x: -1, y: 1 },
    prerequisites: ['expanded_mind'],
    cost: 2,
    effects: [{ type: 'custom', value: 0.05, condition: 'mastery_bonus' }],
    icon: '📊',
    maxRank: 1,
  },
  {
    id: 'memory_palace',
    name: "Memory Palace",
    description: "Streak freezes also apply to weekly quests",
    branch: 'INT',
    tier: 2,
    position: { x: 0, y: 1 },
    prerequisites: ['scholars_insight'],
    cost: 2,
    effects: [{ type: 'custom', value: 1, condition: 'weekly_freeze' }],
    icon: '🏛️',
    maxRank: 1,
  },
  {
    id: 'cognitive_overdrive',
    name: "Cognitive Overdrive",
    description: "After completing 3 mental quests in a day, next quest grants double XP",
    branch: 'INT',
    tier: 2,
    position: { x: 1, y: 1 },
    prerequisites: ['pattern_recognition'],
    cost: 2,
    effects: [{ type: 'custom', value: 1, condition: 'chain_bonus' }],
    icon: '⚡',
    maxRank: 1,
  },

  {
    id: 'parallel_processing',
    name: "Parallel Processing",
    description: "Can have 2 additional active quests beyond normal limit",
    branch: 'INT',
    tier: 3,
    position: { x: -1, y: 2 },
    prerequisites: ['deep_analysis'],
    cost: 3,
    effects: [{ type: 'custom', value: 2, condition: 'extra_slots' }],
    icon: '⚙️',
    maxRank: 1,
  },
  {
    id: 'perfect_recall',
    name: "Perfect Recall",
    description: "Never lose streak progress. Missed days pause streak instead of breaking it",
    branch: 'INT',
    tier: 3,
    position: { x: 0, y: 2 },
    prerequisites: ['memory_palace'],
    cost: 3,
    effects: [{ type: 'custom', value: 1, condition: 'streak_pause' }],
    icon: '💾',
    maxRank: 1,
  },
  {
    id: 'transcendent_intellect',
    name: "Transcendent Intellect",
    description: "Permanently gain +5 INT and +3 STR",
    branch: 'INT',
    tier: 3,
    position: { x: 1, y: 2 },
    prerequisites: ['cognitive_overdrive'],
    cost: 3,
    effects: [
      { type: 'stat_bonus', value: 5, condition: 'INT' },
      { type: 'stat_bonus', value: 3, condition: 'STR' },
    ],
    icon: '🌌',
    maxRank: 1,
  },

  {
    id: 'int_ultimate',
    name: "Monarch of Wisdom",
    description: "All quests grant XP based on total completions (1% per 100 completions). Can see all future quest rewards.",
    branch: 'INT',
    tier: 4,
    position: { x: 0, y: 3 },
    prerequisites: ['parallel_processing', 'perfect_recall', 'transcendent_intellect'],
    cost: 5,
    effects: [
      { type: 'custom', value: 1, condition: 'scaling_xp' },
      { type: 'custom', value: 1, condition: 'full_preview' },
    ],
    icon: '👑',
    maxRank: 1,
  },

  // ============ VIT BRANCH ============
  {
    id: 'iron_constitution',
    name: "Iron Constitution",
    description: "Gain 1 streak freeze per week",
    branch: 'VIT',
    tier: 1,
    position: { x: 0, y: 0 },
    prerequisites: [],
    cost: 1,
    effects: [{ type: 'streak_freeze', value: 1, condition: 'weekly' }],
    icon: '❤️‍🔥',
    maxRank: 1,
  },
  {
    id: 'vital_essence',
    name: "Vital Essence",
    description: "Permanently gain +2 VIT",
    branch: 'VIT',
    tier: 1,
    position: { x: -1, y: 0 },
    prerequisites: [],
    cost: 1,
    effects: [{ type: 'stat_bonus', value: 2, condition: 'VIT' }],
    icon: '💧',
    maxRank: 1,
  },
  {
    id: 'rapid_recovery',
    name: "Rapid Recovery",
    description: "Streak freezes recharge twice as fast",
    branch: 'VIT',
    tier: 1,
    position: { x: 1, y: 0 },
    prerequisites: [],
    cost: 1,
    effects: [{ type: 'streak_freeze', value: 2, condition: 'recharge_rate' }],
    icon: '💚',
    maxRank: 1,
  },

  {
    id: 'immortal_flesh',
    name: "Immortal Flesh",
    description: "Once per month, survive a streak break (streak reduced to 1 instead of 0)",
    branch: 'VIT',
    tier: 2,
    position: { x: -1, y: 1 },
    prerequisites: ['vital_essence'],
    cost: 2,
    effects: [{ type: 'custom', value: 1, condition: 'monthly_survival' }],
    icon: '🧬',
    maxRank: 1,
  },
  {
    id: 'endless_stamina',
    name: "Endless Stamina",
    description: "Daily quests grant 5% more XP for each consecutive day completed (max 50%)",
    branch: 'VIT',
    tier: 2,
    position: { x: 0, y: 1 },
    prerequisites: ['iron_constitution'],
    cost: 2,
    effects: [{ type: 'custom', value: 0.05, condition: 'streak_xp_bonus' }],
    icon: '♾️',
    maxRank: 1,
  },
  {
    id: 'phoenix_down',
    name: "Phoenix Down",
    description: "Once per week, revive a broken streak to half its previous length",
    branch: 'VIT',
    tier: 2,
    position: { x: 1, y: 1 },
    prerequisites: ['rapid_recovery'],
    cost: 2,
    effects: [{ type: 'custom', value: 0.5, condition: 'streak_revive' }],
    icon: '🐦',
    maxRank: 1,
  },

  {
    id: 'eternal_vitality',
    name: "Eternal Vitality",
    description: "Streak freezes accumulate infinitely (no weekly cap)",
    branch: 'VIT',
    tier: 3,
    position: { x: -1, y: 2 },
    prerequisites: ['immortal_flesh'],
    cost: 3,
    effects: [{ type: 'custom', value: 1, condition: 'infinite_freezes' }],
    icon: '💎',
    maxRank: 1,
  },
  {
    id: 'undying_will',
    name: "Undying Will",
    description: "Streak never breaks. Missed days add 'rest days' that don't count against you",
    branch: 'VIT',
    tier: 3,
    position: { x: 0, y: 2 },
    prerequisites: ['endless_stamina'],
    cost: 3,
    effects: [{ type: 'custom', value: 1, condition: 'rest_days' }],
    icon: '☠️',
    maxRank: 1,
  },
  {
    id: 'life_essence',
    name: "Life Essence",
    description: "Permanently gain +5 VIT and +3 AGI",
    branch: 'VIT',
    tier: 3,
    position: { x: 1, y: 2 },
    prerequisites: ['phoenix_down'],
    cost: 3,
    effects: [
      { type: 'stat_bonus', value: 5, condition: 'VIT' },
      { type: 'stat_bonus', value: 3, condition: 'AGI' },
    ],
    icon: '💖',
    maxRank: 1,
  },

  {
    id: 'vit_ultimate',
    name: "Monarch of Life",
    description: "Immortal streak. All quests grant 25% more XP. Gain 1 free streak freeze daily.",
    branch: 'VIT',
    tier: 4,
    position: { x: 0, y: 3 },
    prerequisites: ['eternal_vitality', 'undying_will', 'life_essence'],
    cost: 5,
    effects: [
      { type: 'custom', value: 1, condition: 'immortal_streak' },
      { type: 'xp_multiplier', value: 0.25, condition: 'all' },
      { type: 'streak_freeze', value: 1, condition: 'daily' },
    ],
    icon: '👑',
    maxRank: 1,
  },

  // ============ SENSE BRANCH ============
  {
    id: 'danger_sense',
    name: "Danger Sense",
    description: "See quest difficulty before accepting. 10% chance to downgrade difficulty",
    branch: 'SENSE',
    tier: 1,
    position: { x: 0, y: 0 },
    prerequisites: [],
    cost: 1,
    effects: [
      { type: 'custom', value: 1, condition: 'see_difficulty' },
      { type: 'custom', value: 0.10, condition: 'downgrade_chance' },
    ],
    icon: '👁️',
    maxRank: 1,
  },
  {
    id: 'heightened_awareness',
    name: "Heightened Awareness",
    description: "Permanently gain +2 SENSE",
    branch: 'SENSE',
    tier: 1,
    position: { x: -1, y: 0 },
    prerequisites: [],
    cost: 1,
    effects: [{ type: 'stat_bonus', value: 2, condition: 'SENSE' }],
    icon: '👂',
    maxRank: 1,
  },
  {
    id: 'sixth_sense',
    name: "Sixth Sense",
    description: "10% chance to receive a bonus shadow fragment when extracting",
    branch: 'SENSE',
    tier: 1,
    position: { x: 1, y: 0 },
    prerequisites: [],
    cost: 1,
    effects: [{ type: 'shadow_bonus', value: 0.10 }],
    icon: '✨',
    maxRank: 1,
  },

  {
    id: 'predator_instinct',
    name: "Predator Instinct",
    description: "S-Rank quests have 20% chance to spawn a bonus gate",
    branch: 'SENSE',
    tier: 2,
    position: { x: -1, y: 1 },
    prerequisites: ['heightened_awareness'],
    cost: 2,
    effects: [{ type: 'gate_key_chance', value: 0.20, condition: 's_rank' }],
    icon: '🦁',
    maxRank: 1,
  },
  {
    id: 'soul_sight',
    name: "Soul Sight",
    description: "See hidden stats of shadows (affinity, potential rank)",
    branch: 'SENSE',
    tier: 2,
    position: { x: 0, y: 1 },
    prerequisites: ['danger_sense'],
    cost: 2,
    effects: [{ type: 'custom', value: 1, condition: 'shadow_insight' }],
    icon: '👻',
    maxRank: 1,
  },
  {
    id: 'mana_sense',
    name: "Mana Sense",
    description: "Detect when a gate is about to spawn (1 hour warning)",
    branch: 'SENSE',
    tier: 2,
    position: { x: 1, y: 1 },
    prerequisites: ['sixth_sense'],
    cost: 2,
    effects: [{ type: 'custom', value: 1, condition: 'gate_warning' }],
    icon: '💫',
    maxRank: 1,
  },

  {
    id: 'dimensional_awareness',
    name: "Dimensional Awareness",
    description: "Shadows gain 25% more XP from all sources",
    branch: 'SENSE',
    tier: 3,
    position: { x: -1, y: 2 },
    prerequisites: ['predator_instinct'],
    cost: 3,
    effects: [{ type: 'shadow_bonus', value: 0.25 }],
    icon: '🌌',
    maxRank: 1,
  },
  {
    id: 'true_sight',
    name: "True Sight",
    description: "Always see the true difficulty and rewards of gates before entering",
    branch: 'SENSE',
    tier: 3,
    position: { x: 0, y: 2 },
    prerequisites: ['soul_sight'],
    cost: 3,
    effects: [{ type: 'custom', value: 1, condition: 'gate_transparency' }],
    icon: '🔍',
    maxRank: 1,
  },
  {
    id: 'world_eye',
    name: "World Eye",
    description: "Permanently gain +5 SENSE and +3 INT",
    branch: 'SENSE',
    tier: 3,
    position: { x: 1, y: 2 },
    prerequisites: ['mana_sense'],
    cost: 3,
    effects: [
      { type: 'stat_bonus', value: 5, condition: 'SENSE' },
      { type: 'stat_bonus', value: 3, condition: 'INT' },
    ],
    icon: '🌍',
    maxRank: 1,
  },

  {
    id: 'sense_ultimate',
    name: "Monarch of Shadows",
    description: "All shadows gain double XP. Can extract shadows at 3-day streak. Gate rewards doubled.",
    branch: 'SENSE',
    tier: 4,
    position: { x: 0, y: 3 },
    prerequisites: ['dimensional_awareness', 'true_sight', 'world_eye'],
    cost: 5,
    effects: [
      { type: 'shadow_bonus', value: 1.0 },
      { type: 'custom', value: 1, condition: 'early_extraction' },
      { type: 'custom', value: 2, condition: 'gate_rewards' },
    ],
    icon: '👑',
    maxRank: 1,
  },
];

// Helper functions
export function getSkillsByBranch(branch: SkillBranch): Skill[] {
  return SKILL_TREE.filter(s => s.branch === branch);
}

export function getSkillsByTier(tier: SkillTier): Skill[] {
  return SKILL_TREE.filter(s => s.tier === tier);
}

export function getSkillById(id: string): Skill | undefined {
  return SKILL_TREE.find(s => s.id === id);
}

export function getPrerequisites(skillId: string): Skill[] {
  const skill = getSkillById(skillId);
  if (!skill) return [];
  return skill.prerequisites.map(id => getSkillById(id)!).filter(Boolean);
}

export function isUnlocked(skillId: string, unlockedSkills: string[]): boolean {
  return unlockedSkills.includes(skillId);
}

export function canUnlock(skillId: string, unlockedSkills: string[]): boolean {
  const skill = getSkillById(skillId);
  if (!skill) return false;
  if (isUnlocked(skillId, unlockedSkills)) return false;
  return skill.prerequisites.every(prereq => unlockedSkills.includes(prereq));
}

export function getBranchColor(branch: SkillBranch): string {
  const colors: Record<SkillBranch, string> = {
    STR: '#ef4444',
    AGI: '#22c55e',
    INT: '#3b82f6',
    VIT: '#f59e0b',
    SENSE: '#a855f7',
  };
  return colors[branch];
}

export const TIER_LEVEL_REQUIREMENTS: Record<SkillTier, number> = {
  1: 5,
  2: 15,
  3: 30,
  4: 50,
};