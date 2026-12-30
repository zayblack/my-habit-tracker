import type {
  BonusQuestState,
  Gate,
  GateKey,
  GateObjective,
  GateProgress,
  GateReward,
  GateRequirement,
  Habit,
  HabitCompletion,
  HunterState,
  HunterStats,
  QuestDifficulty,
  Shadow,
  StatType,
} from '../types';
import type { SkillTreeState } from '../types/skills';
import { getSkillById } from '../types/skills';
import type { ChainLength } from '../types';
import { DIFFICULTY_XP, QUEST_FREQUENCIES, RANK_ORDER } from '../types';
import { calculateLevelFromXp, calculateRankFromXp } from './xp';
import { isChainSupported } from './chain';

export const BACKUP_VERSION = '1.0.0';
const SUPPORTED_BACKUP_VERSIONS: readonly string[] = [BACKUP_VERSION];

export interface BackupData {
  hunter: HunterState;
  habits: Habit[];
  completions: HabitCompletion[];
  shadows: Shadow[];
  gates: Gate[];
  gateProgress: GateProgress[];
  gateKeys: GateKey[];
  skills: SkillTreeState;
  /** Quest ids whose released shadows should stay opted out of extraction. */
  dismissedShadowHabitIds: string[];
  /** Focus categories, resolved bonus offers, and one-time notification history. */
  bonusQuests: BonusQuestState;
}

export interface BackupFile extends BackupData {
  version: string;
  exportedAt: number;
}

/** Thrown when an imported file is not a valid backup. The message is safe to show to the user. */
export class BackupValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupValidationError';
  }
}

const DIFFICULTIES: readonly QuestDifficulty[] = ['Easy', 'Normal', 'Hard', 'S-Rank'];
const FREQUENCIES: readonly Habit['frequency'][] = QUEST_FREQUENCIES;
const STATS: readonly StatType[] = ['STR', 'AGI', 'INT', 'VIT', 'SENSE'];
const GATE_TYPES: readonly Gate['type'][] = ['daily', 'weekly', 'special', 'boss'];
const GATE_DIFFICULTIES: readonly Gate['difficulty'][] = ['Normal', 'Hard', 'Nightmare'];
const OBJECTIVE_TYPES: readonly GateObjective['type'][] = [
  'complete_quests',
  'earn_xp',
  'maintain_streak',
  'specific_quest',
  'complete_difficulty',
  'earn_stat_xp',
];
const REWARD_TYPES: readonly GateReward['type'][] = [
  'xp',
  'stat_points',
  'gate_key',
  'shadow_fragment',
  'cosmetic',
  'streak_freeze',
  'xp_potion',
];
const KEY_RARITIES: readonly GateKey['rarity'][] = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];

const LIMITS = {
  habits: 500,
  completionRecords: 100_000,
  habitCompletionDates: 100_000,
  shadows: 500,
  gates: 500,
  objectives: 50,
  rewards: 50,
  gateKeys: 5_000,
  skillIds: 500,
  idLength: 128,
  nameLength: 100,
  descriptionLength: 2_000,
  xp: 1_000_000_000,
  timestamp: 8_640_000_000_000_000, // max representable JS Date
  gateDuration: 315_576_000_000, // 10 years in ms
};

function fail(path: string, message: string): never {
  throw new BackupValidationError(`${path} ${message}.`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asRecord(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) fail(path, 'must be an object');
  return value;
}

function asArray(value: unknown, path: string, maxLength: number): unknown[] {
  if (!Array.isArray(value)) fail(path, 'must be an array');
  if (value.length > maxLength) fail(path, `contains too many entries (max ${maxLength})`);
  return value;
}

function requiredString(value: unknown, path: string, maxLength: number): string {
  if (typeof value !== 'string') fail(path, 'must be a string');
  if (value.trim().length === 0) fail(path, 'must not be empty');
  if (value.length > maxLength) fail(path, `must be at most ${maxLength} characters`);
  return value;
}

function optionalString(value: unknown, path: string, fallback: string, maxLength: number): string {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'string') fail(path, 'must be a string');
  if (value.length > maxLength) fail(path, `must be at most ${maxLength} characters`);
  return value;
}

function finiteNumber(
  value: unknown,
  path: string,
  options: { min?: number; max?: number } = {},
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(path, 'must be a finite number');
  const { min = Number.NEGATIVE_INFINITY, max = Number.POSITIVE_INFINITY } = options;
  if (value < min || value > max) {
    if (Number.isFinite(min) && Number.isFinite(max)) {
      fail(path, `must be between ${min} and ${max}`);
    }
    if (Number.isFinite(min)) fail(path, `must be at least ${min}`);
    fail(path, `must be at most ${max}`);
  }
  return value;
}

function integer(
  value: unknown,
  path: string,
  options: { min?: number; max?: number } = {},
): number {
  const num = finiteNumber(value, path, options);
  if (!Number.isInteger(num)) fail(path, 'must be a whole number');
  return num;
}

function pickInteger(
  value: unknown,
  path: string,
  fallback: number,
  options: { min?: number; max?: number } = {},
): number {
  return value === undefined || value === null ? fallback : integer(value, path, options);
}

function pickNumber(
  value: unknown,
  path: string,
  fallback: number,
  options: { min?: number; max?: number } = {},
): number {
  return value === undefined || value === null ? fallback : finiteNumber(value, path, options);
}

function pickBoolean(value: unknown, path: string, fallback: boolean): boolean {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'boolean') fail(path, 'must be true or false');
  return value;
}

function enumValue<T extends string>(value: unknown, allowed: readonly T[], path: string): T {
  if (typeof value !== 'string' || !(allowed as readonly string[]).includes(value)) {
    fail(path, `must be one of: ${allowed.join(', ')}`);
  }
  return value as T;
}

function nullableTimestamp(value: unknown, path: string): number | null {
  if (value === undefined || value === null) return null;
  return finiteNumber(value, path, { min: 0, max: LIMITS.timestamp });
}

function timestamp(value: unknown, path: string): number {
  return finiteNumber(value, path, { min: 0, max: LIMITS.timestamp });
}

/** Optional chain length: null/undefined means no chain; only 2 or 3 are accepted on supported cadences. */
function parseChainLength(
  value: unknown,
  frequency: Habit['frequency'],
  path: string,
): ChainLength | null {
  if (value === undefined || value === null) return null;
  if (!isChainSupported(frequency)) {
    fail(path, 'is only supported for Daily, MWF and TTHS quests');
  }
  const length = integer(value, path, { min: 2, max: 3 });
  if (length !== 2 && length !== 3) fail(path, 'must be 2 or 3');
  return length as ChainLength;
}

function parseStringList(value: unknown, path: string, maxItems = 200): string[] {
  const list = asArray(value, path, maxItems);
  const seen = new Set<string>();
  const out: string[] = [];
  list.forEach((item, index) => {
    const parsed = requiredString(item, `${path}[${index}]`, LIMITS.idLength);
    if (!seen.has(parsed)) {
      seen.add(parsed);
      out.push(parsed);
    }
  });
  return out;
}

function parseBonusQuestState(value: unknown, path: string): BonusQuestState {
  const empty: BonusQuestState = {
    focusStats: [],
    acceptedTemplateIds: [],
    dismissedTemplateIds: [],
    notifiedTemplateIds: [],
  };
  if (value === undefined || value === null) return empty;

  const raw = asRecord(value, path);
  const rawFocus =
    raw.focusStats === undefined || raw.focusStats === null
      ? []
      : asArray(raw.focusStats, `${path}.focusStats`, STATS.length);
  const focusSet = new Set<StatType>();
  rawFocus.forEach((item, index) => {
    focusSet.add(enumValue(item, STATS, `${path}.focusStats[${index}]`));
  });

  const parseIds = (key: keyof BonusQuestState): string[] => {
    const list = raw[key];
    if (list === undefined || list === null) return [];
    return parseStringList(list, `${path}.${key}`, LIMITS.habits);
  };

  const acceptedTemplateIds = parseIds('acceptedTemplateIds');
  const dismissedTemplateIds = parseIds('dismissedTemplateIds');
  const acceptedSet = new Set(acceptedTemplateIds);
  if (dismissedTemplateIds.some((id) => acceptedSet.has(id))) {
    fail(`${path}.dismissedTemplateIds`, 'must not include accepted offers');
  }

  return {
    focusStats: STATS.filter((stat) => focusSet.has(stat)),
    acceptedTemplateIds,
    dismissedTemplateIds,
    notifiedTemplateIds: parseIds('notifiedTemplateIds'),
  };
}

// ---------------------------------------------------------------------------
// Hunter
// ---------------------------------------------------------------------------

function parseHunter(value: unknown, path: string): HunterState {
  const raw = asRecord(value, path);
  const totalXp = integer(raw.totalXp, `${path}.totalXp`, { min: 0, max: LIMITS.xp });

  const rawStats = asRecord(raw.stats, `${path}.stats`);
  const stats = {} as HunterStats;
  for (const stat of STATS) {
    stats[stat] = integer(rawStats[stat], `${path}.stats.${stat}`, { min: 0, max: 1_000_000 });
  }

  // Level, XP into level and rank are always derived from totalXp so the state stays consistent.
  const { level, xpIntoLevel } = calculateLevelFromXp(totalXp);
  const rank = calculateRankFromXp(totalXp);

  return {
    level,
    xp: xpIntoLevel,
    totalXp,
    rank,
    stats,
    statPoints: integer(raw.statPoints, `${path}.statPoints`, { min: 0, max: 1_000_000 }),
  };
}

// ---------------------------------------------------------------------------
// Quests
// ---------------------------------------------------------------------------

function parseHabit(value: unknown, path: string, seenIds: Set<string>): Habit {
  const raw = asRecord(value, path);
  const id = requiredString(raw.id, `${path}.id`, LIMITS.idLength);
  if (seenIds.has(id)) fail(`${path}.id`, 'duplicates another quest id');
  seenIds.add(id);

  const name = requiredString(raw.name, `${path}.name`, LIMITS.nameLength);
  const description = optionalString(raw.description, `${path}.description`, '', LIMITS.descriptionLength);
  const difficulty = enumValue(raw.difficulty, DIFFICULTIES, `${path}.difficulty`);
  const frequency = enumValue(raw.frequency, FREQUENCIES, `${path}.frequency`);
  const stat = enumValue(raw.stat, STATS, `${path}.stat`);
  // Optional display-only deadline; older backups without one normalize to null.
  const deadline = nullableTimestamp(raw.deadline, `${path}.deadline`);
  // Optional sequential chain length; older backups without one normalize to null.
  const chainLength = parseChainLength(raw.chainLength, frequency, `${path}.chainLength`);
  const xpReward = pickInteger(raw.xpReward, `${path}.xpReward`, DIFFICULTY_XP[difficulty], {
    min: 0,
    max: 1_000_000,
  });
  const createdAt = timestamp(raw.createdAt, `${path}.createdAt`);
  const updatedAt = pickNumber(raw.updatedAt, `${path}.updatedAt`, createdAt, {
    min: 0,
    max: LIMITS.timestamp,
  });
  const isActive = pickBoolean(raw.isActive, `${path}.isActive`, true);
  const currentStreak = pickInteger(raw.currentStreak, `${path}.currentStreak`, 0, {
    min: 0,
    max: 1_000_000,
  });
  const longestStreak = Math.max(
    currentStreak,
    pickInteger(raw.longestStreak, `${path}.longestStreak`, currentStreak, { min: 0, max: 1_000_000 }),
  );
  const lastCompletedAt = nullableTimestamp(raw.lastCompletedAt, `${path}.lastCompletedAt`);

  const rawDates =
    raw.completions === undefined || raw.completions === null
      ? []
      : asArray(raw.completions, `${path}.completions`, LIMITS.habitCompletionDates);
  const uniqueDates = new Set<number>();
  rawDates.forEach((item, index) => {
    uniqueDates.add(finiteNumber(item, `${path}.completions[${index}]`, { min: 0, max: LIMITS.timestamp }));
  });
  const completions = [...uniqueDates].sort((a, b) => b - a);

  return {
    id,
    name,
    description,
    difficulty,
    frequency,
    stat,
    deadline,
    chainLength,
    xpReward,
    createdAt,
    updatedAt,
    isActive,
    currentStreak,
    longestStreak,
    lastCompletedAt,
    completions,
  };
}

function parseHabitCompletion(
  value: unknown,
  path: string,
  seenIds: Set<string>,
): HabitCompletion {
  const raw = asRecord(value, path);
  const id = requiredString(raw.id, `${path}.id`, LIMITS.idLength);
  if (seenIds.has(id)) fail(`${path}.id`, 'duplicates another completion id');
  seenIds.add(id);

  const completion: HabitCompletion = {
    id,
    habitId: requiredString(raw.habitId, `${path}.habitId`, LIMITS.idLength),
    completedAt: timestamp(raw.completedAt, `${path}.completedAt`),
    xpGained: integer(raw.xpGained, `${path}.xpGained`, { min: 0, max: LIMITS.xp }),
    streakAtCompletion: integer(raw.streakAtCompletion, `${path}.streakAtCompletion`, {
      min: 0,
      max: 1_000_000,
    }),
  };
  if (raw.habitName !== undefined && raw.habitName !== null) {
    completion.habitName = requiredString(raw.habitName, `${path}.habitName`, LIMITS.nameLength);
  }
  if (raw.difficulty !== undefined && raw.difficulty !== null) {
    completion.difficulty = enumValue(raw.difficulty, DIFFICULTIES, `${path}.difficulty`);
  }
  if (raw.stat !== undefined && raw.stat !== null) {
    completion.stat = enumValue(raw.stat, STATS, `${path}.stat`);
  }

  // Optional chain stage snapshot: stage and size travel together, bonus is optional.
  const hasChainStage = raw.chainStage !== undefined && raw.chainStage !== null;
  const hasChainSize = raw.chainSize !== undefined && raw.chainSize !== null;
  const hasChainBonus = raw.chainBonus !== undefined && raw.chainBonus !== null;
  if (hasChainStage || hasChainSize || hasChainBonus) {
    if (!hasChainStage) fail(`${path}.chainStage`, 'is required when chain metadata is present');
    if (!hasChainSize) fail(`${path}.chainSize`, 'is required when chain metadata is present');
    const chainSize = integer(raw.chainSize, `${path}.chainSize`, { min: 2, max: 3 });
    if (chainSize !== 2 && chainSize !== 3) fail(`${path}.chainSize`, 'must be 2 or 3');
    const chainStage = integer(raw.chainStage, `${path}.chainStage`, { min: 1, max: 3 });
    if (chainStage > chainSize) fail(`${path}.chainStage`, 'must not be greater than chainSize');
    completion.chainStage = chainStage;
    completion.chainSize = chainSize;
    if (hasChainBonus) {
      completion.chainBonus = integer(raw.chainBonus, `${path}.chainBonus`, { min: 0, max: LIMITS.xp });
    }
  }
  return completion;
}

// ---------------------------------------------------------------------------
// Shadows
// ---------------------------------------------------------------------------

function parseShadow(
  value: unknown,
  path: string,
  seenIds: Set<string>,
  seenHabitIds: Set<string>,
): Shadow {
  const raw = asRecord(value, path);
  const id = requiredString(raw.id, `${path}.id`, LIMITS.idLength);
  if (seenIds.has(id)) fail(`${path}.id`, 'duplicates another shadow id');
  seenIds.add(id);

  const habitId = requiredString(raw.habitId, `${path}.habitId`, LIMITS.idLength);
  if (seenHabitIds.has(habitId)) fail(`${path}.habitId`, 'duplicates a shadow for the same quest');
  seenHabitIds.add(habitId);

  return {
    id,
    habitId,
    habitName: requiredString(raw.habitName, `${path}.habitName`, LIMITS.nameLength),
    stat: enumValue(raw.stat, STATS, `${path}.stat`),
    level: integer(raw.level, `${path}.level`, { min: 1, max: 1_000_000 }),
    totalCompletions: integer(raw.totalCompletions, `${path}.totalCompletions`, {
      min: 0,
      max: LIMITS.xp,
    }),
    extractedAt: timestamp(raw.extractedAt, `${path}.extractedAt`),
    rank: enumValue(raw.rank, RANK_ORDER, `${path}.rank`),
  };
}

// ---------------------------------------------------------------------------
// Gates
// ---------------------------------------------------------------------------

function parseGateObjective(
  value: unknown,
  path: string,
  seenIds: Set<string>,
): GateObjective {
  const raw = asRecord(value, path);
  const id = requiredString(raw.id, `${path}.id`, LIMITS.idLength);
  if (seenIds.has(id)) fail(`${path}.id`, 'duplicates another objective id');
  seenIds.add(id);

  const target = integer(raw.target, `${path}.target`, { min: 1, max: 1_000_000_000 });
  const current = Math.min(
    pickInteger(raw.current, `${path}.current`, 0, { min: 0, max: 1_000_000_000 }),
    target,
  );

  const objective: GateObjective = {
    id,
    type: enumValue(raw.type, OBJECTIVE_TYPES, `${path}.type`),
    target,
    current,
    description: optionalString(raw.description, `${path}.description`, '', 500),
  };

  if (raw.questId !== undefined && raw.questId !== null) {
    objective.questId = requiredString(raw.questId, `${path}.questId`, LIMITS.idLength);
  }
  if (raw.difficulty !== undefined && raw.difficulty !== null) {
    objective.difficulty = enumValue(raw.difficulty, DIFFICULTIES, `${path}.difficulty`);
  }
  if (raw.stat !== undefined && raw.stat !== null) {
    objective.stat = enumValue(raw.stat, STATS, `${path}.stat`);
  }

  return objective;
}

function parseGateObjectives(value: unknown, path: string): GateObjective[] {
  const list = asArray(value, path, LIMITS.objectives);
  const seenIds = new Set<string>();
  return list.map((item, index) => parseGateObjective(item, `${path}[${index}]`, seenIds));
}

function parseGateReward(value: unknown, path: string): GateReward {
  const raw = asRecord(value, path);
  const reward: GateReward = {
    type: enumValue(raw.type, REWARD_TYPES, `${path}.type`),
    amount: integer(raw.amount, `${path}.amount`, { min: 0, max: 1_000_000_000 }),
    description: optionalString(raw.description, `${path}.description`, '', 500),
  };
  if (raw.itemId !== undefined && raw.itemId !== null) {
    reward.itemId = requiredString(raw.itemId, `${path}.itemId`, LIMITS.idLength);
  }
  return reward;
}

function parseGateRequirements(value: unknown, path: string): GateRequirement {
  const raw = asRecord(value, path);
  const requirements: GateRequirement = {};

  if (raw.minLevel !== undefined && raw.minLevel !== null) {
    requirements.minLevel = integer(raw.minLevel, `${path}.minLevel`, { min: 1, max: 1_000 });
  }
  if (raw.minRank !== undefined && raw.minRank !== null) {
    requirements.minRank = enumValue(raw.minRank, RANK_ORDER, `${path}.minRank`);
  }
  if (raw.requiredStats !== undefined && raw.requiredStats !== null) {
    const rawStats = asRecord(raw.requiredStats, `${path}.requiredStats`);
    const requiredStats: Partial<Record<StatType, number>> = {};
    for (const stat of STATS) {
      const statValue = rawStats[stat];
      if (statValue !== undefined && statValue !== null) {
        requiredStats[stat] = integer(statValue, `${path}.requiredStats.${stat}`, {
          min: 0,
          max: 1_000_000,
        });
      }
    }
    requirements.requiredStats = requiredStats;
  }
  if (raw.requiredQuests !== undefined && raw.requiredQuests !== null) {
    requirements.requiredQuests = parseStringList(raw.requiredQuests, `${path}.requiredQuests`);
  }
  if (raw.keyItems !== undefined && raw.keyItems !== null) {
    requirements.keyItems = parseStringList(raw.keyItems, `${path}.keyItems`);
  }

  return requirements;
}

function parseGate(value: unknown, path: string, seenIds: Set<string>): Gate {
  const raw = asRecord(value, path);
  const id = requiredString(raw.id, `${path}.id`, LIMITS.idLength);
  if (seenIds.has(id)) fail(`${path}.id`, 'duplicates another gate id');
  seenIds.add(id);

  const type = enumValue(raw.type, GATE_TYPES, `${path}.type`);
  const difficulty = enumValue(raw.difficulty, GATE_DIFFICULTIES, `${path}.difficulty`);
  const spawnedAt = timestamp(raw.spawnedAt, `${path}.spawnedAt`);
  const expiresAt = timestamp(raw.expiresAt, `${path}.expiresAt`);
  if (expiresAt < spawnedAt) fail(`${path}.expiresAt`, 'must not be earlier than spawnedAt');

  const rawRewards =
    raw.rewards === undefined || raw.rewards === null
      ? []
      : asArray(raw.rewards, `${path}.rewards`, LIMITS.rewards);

  const gate: Gate = {
    id,
    name: requiredString(raw.name, `${path}.name`, LIMITS.nameLength),
    description: optionalString(raw.description, `${path}.description`, '', 500),
    type,
    difficulty,
    objectives: parseGateObjectives(raw.objectives, `${path}.objectives`),
    rewards: rawRewards.map((item, index) => parseGateReward(item, `${path}.rewards[${index}]`)),
    requirements:
      raw.requirements === undefined || raw.requirements === null
        ? {}
        : parseGateRequirements(raw.requirements, `${path}.requirements`),
    timeLimit: finiteNumber(raw.timeLimit, `${path}.timeLimit`, { min: 0, max: LIMITS.gateDuration }),
    cooldown: finiteNumber(raw.cooldown, `${path}.cooldown`, { min: 0, max: LIMITS.gateDuration }),
    spawnedAt,
    expiresAt,
    completedAt: nullableTimestamp(raw.completedAt, `${path}.completedAt`),
    claimedAt: nullableTimestamp(raw.claimedAt, `${path}.claimedAt`),
    isActive: pickBoolean(raw.isActive, `${path}.isActive`, true),
    icon: optionalString(raw.icon, `${path}.icon`, '🚪', 16),
    color: optionalString(raw.color, `${path}.color`, '#00d4ff', 32),
  };

  const backgroundPattern = optionalString(raw.backgroundPattern, `${path}.backgroundPattern`, '', 200);
  if (backgroundPattern) gate.backgroundPattern = backgroundPattern;

  return gate;
}

function parseGateProgress(value: unknown, path: string): GateProgress {
  const raw = asRecord(value, path);
  return {
    gateId: requiredString(raw.gateId, `${path}.gateId`, LIMITS.idLength),
    objectives: parseGateObjectives(raw.objectives, `${path}.objectives`),
    startedAt: pickNumber(raw.startedAt, `${path}.startedAt`, 0, { min: 0, max: LIMITS.timestamp }),
    lastUpdated: pickNumber(raw.lastUpdated, `${path}.lastUpdated`, 0, { min: 0, max: LIMITS.timestamp }),
  };
}

/**
 * Keeps only progress belonging to gates in the backup and makes each progress
 * record mirror its gate's objectives so cards and the progress checker agree.
 */
function reconcileGateProgress(gates: Gate[], rawProgress: unknown): GateProgress[] {
  const rawList =
    rawProgress === undefined || rawProgress === null
      ? []
      : asArray(rawProgress, 'gateProgress', LIMITS.gates);

  const gateIds = new Set(gates.map((gate) => gate.id));
  const parsed = new Map<string, GateProgress>();

  rawList.forEach((item, index) => {
    const progress = parseGateProgress(item, `gateProgress[${index}]`);
    if (!gateIds.has(progress.gateId)) return;
    if (parsed.has(progress.gateId)) {
      fail(`gateProgress[${index}].gateId`, 'duplicates progress for another gate');
    }
    parsed.set(progress.gateId, progress);
  });

  const now = Date.now();
  return gates.map((gate) => {
    const existing = parsed.get(gate.id);
    const currentById = new Map((existing?.objectives ?? []).map((objective) => [objective.id, objective.current]));

    return {
      gateId: gate.id,
      objectives: gate.objectives.map((objective) => ({
        ...objective,
        current: Math.min(
          Math.max(objective.current, currentById.get(objective.id) ?? 0),
          objective.target,
        ),
      })),
      startedAt: existing?.startedAt ?? gate.spawnedAt,
      lastUpdated: existing?.lastUpdated ?? now,
    };
  });
}

function parseGateKey(value: unknown, path: string, seenIds: Set<string>): GateKey {
  const raw = asRecord(value, path);
  const id = requiredString(raw.id, `${path}.id`, LIMITS.idLength);
  if (seenIds.has(id)) fail(`${path}.id`, 'duplicates another gate key id');
  seenIds.add(id);

  return {
    id,
    name: requiredString(raw.name, `${path}.name`, LIMITS.nameLength),
    description: optionalString(raw.description, `${path}.description`, '', 500),
    gateType: enumValue(raw.gateType, GATE_TYPES, `${path}.gateType`),
    rarity: enumValue(raw.rarity, KEY_RARITIES, `${path}.rarity`),
    obtainedAt: timestamp(raw.obtainedAt, `${path}.obtainedAt`),
    usedAt: nullableTimestamp(raw.usedAt, `${path}.usedAt`),
  };
}

// ---------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------

function parseSkills(value: unknown, path: string): SkillTreeState {
  const raw = asRecord(value, path);
  const rawUnlocked =
    raw.unlockedSkills === undefined || raw.unlockedSkills === null
      ? []
      : asArray(raw.unlockedSkills, `${path}.unlockedSkills`, LIMITS.skillIds);

  const seen = new Set<string>();
  const unlockedSkills: string[] = [];
  rawUnlocked.forEach((item, index) => {
    const id = requiredString(item, `${path}.unlockedSkills[${index}]`, LIMITS.idLength);
    if (!getSkillById(id)) {
      fail(`${path}.unlockedSkills[${index}]`, `"${id}" is not a known skill id`);
    }
    if (!seen.has(id)) {
      seen.add(id);
      unlockedSkills.push(id);
    }
  });

  // Validate the point fields even though the values are re-derived from hunter state below.
  pickInteger(raw.allocatedPoints, `${path}.allocatedPoints`, 0, { min: 0, max: 1_000_000 });
  pickInteger(raw.availablePoints, `${path}.availablePoints`, 0, { min: 0, max: 1_000_000 });

  return {
    unlockedSkills,
    allocatedPoints: 0,
    availablePoints: 0,
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Validates and normalizes an already-parsed backup object. */
export function validateBackup(raw: unknown): BackupData {
  if (!isRecord(raw)) {
    throw new BackupValidationError('This file is not a Solo Leveling Habit Tracker backup.');
  }
  if (raw.version !== undefined && raw.version !== null) {
    if (typeof raw.version !== 'string') fail('version', 'must be a string');
    if (!SUPPORTED_BACKUP_VERSIONS.includes(raw.version)) {
      fail('version', `"${raw.version}" is not supported (expected ${BACKUP_VERSION})`);
    }
  }
  if (raw.hunter === undefined || raw.habits === undefined) {
    throw new BackupValidationError(
      "This file isn't a Solo Leveling Habit Tracker backup (missing hunter or habits data).",
    );
  }

  const hunter = parseHunter(raw.hunter, 'hunter');

  const rawHabits = asArray(raw.habits, 'habits', LIMITS.habits);
  const seenHabitIds = new Set<string>();
  const habits = rawHabits.map((item, index) => parseHabit(item, `habits[${index}]`, seenHabitIds));
  const habitIds = new Set(habits.map((habit) => habit.id));

  const rawCompletions =
    raw.completions === undefined || raw.completions === null
      ? []
      : asArray(raw.completions, 'completions', LIMITS.completionRecords);
  const seenCompletionIds = new Set<string>();
  const completions: HabitCompletion[] = [];
  rawCompletions.forEach((item, index) => {
    const completion = parseHabitCompletion(item, `completions[${index}]`, seenCompletionIds);
    // Drop legacy orphaned completion records without snapshots (cleans up old junk history),
    // but keep completions for deleted quests when their quest details were snapshotted.
    const hasSnapshot =
      completion.habitName !== undefined ||
      completion.difficulty !== undefined ||
      completion.stat !== undefined;
    if (habitIds.has(completion.habitId) || hasSnapshot) completions.push(completion);
  });

  const rawShadows =
    raw.shadows === undefined || raw.shadows === null
      ? []
      : asArray(raw.shadows, 'shadows', LIMITS.shadows);
  const seenShadowIds = new Set<string>();
  const seenShadowHabitIds = new Set<string>();
  const shadows = rawShadows.map((item, index) =>
    parseShadow(item, `shadows[${index}]`, seenShadowIds, seenShadowHabitIds),
  );

  const rawGates =
    raw.gates === undefined || raw.gates === null ? [] : asArray(raw.gates, 'gates', LIMITS.gates);
  const seenGateIds = new Set<string>();
  const gates = rawGates.map((item, index) => parseGate(item, `gates[${index}]`, seenGateIds));
  const gateProgress = reconcileGateProgress(gates, raw.gateProgress);

  const rawKeys =
    raw.gateKeys === undefined || raw.gateKeys === null
      ? []
      : asArray(raw.gateKeys, 'gateKeys', LIMITS.gateKeys);
  const seenKeyIds = new Set<string>();
  const gateKeys = rawKeys.map((item, index) => parseGateKey(item, `gateKeys[${index}]`, seenKeyIds));

  const parsedSkills =
    raw.skills === undefined || raw.skills === null
      ? { unlockedSkills: [], allocatedPoints: 0, availablePoints: 0 }
      : parseSkills(raw.skills, 'skills');
  // Reconcile skills with the hunter: allocated points are the sum of unlocked skill costs and
  // available points always mirror the hunter's unallocated stat points.
  const skills: SkillTreeState = {
    unlockedSkills: parsedSkills.unlockedSkills,
    allocatedPoints: parsedSkills.unlockedSkills.reduce(
      (sum, id) => sum + (getSkillById(id)?.cost ?? 0),
      0,
    ),
    availablePoints: hunter.statPoints,
  };

  const dismissedShadowHabitIds =
    raw.dismissedShadowHabitIds === undefined || raw.dismissedShadowHabitIds === null
      ? []
      : parseStringList(raw.dismissedShadowHabitIds, 'dismissedShadowHabitIds', LIMITS.habits);

  const bonusQuests = parseBonusQuestState(raw.bonusQuests, 'bonusQuests');

  return {
    hunter,
    habits,
    completions,
    shadows,
    gates,
    gateProgress,
    gateKeys,
    skills,
    dismissedShadowHabitIds,
    bonusQuests,
  };
}

/** Parses backup JSON text and validates its contents. Throws BackupValidationError on failure. */
export function parseBackup(text: string): BackupData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BackupValidationError('That file is not valid JSON.');
  }
  return validateBackup(parsed);
}

/** Builds a plain (non-reactive) backup file object ready to be serialized. */
export function createBackup(data: BackupData): BackupFile {
  return JSON.parse(
    JSON.stringify({
      ...data,
      exportedAt: Date.now(),
      version: BACKUP_VERSION,
    }),
  ) as BackupFile;
}
