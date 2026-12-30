import { describe, expect, it, vi } from 'vitest';
import {
  BACKUP_VERSION,
  BackupValidationError,
  createBackup,
  parseBackup,
  validateBackup,
} from '../backup';
import type { BackupData } from '../backup';

const STATS = { STR: 10, AGI: 10, INT: 10, VIT: 10, SENSE: 10 };

function rawHabit(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'habit-1',
    name: 'Morning Run',
    description: 'Run 5k',
    difficulty: 'Normal',
    frequency: 'Daily',
    stat: 'STR',
    createdAt: 1_700_000_000_000,
    ...overrides,
  };
}

function rawBackup(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    hunter: { totalXp: 0, stats: { ...STATS }, statPoints: 0 },
    habits: [],
    ...overrides,
  };
}

function expectValidationError(fn: () => unknown, pattern: RegExp): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(BackupValidationError);
    expect((error as Error).name).toBe('BackupValidationError');
    expect((error as Error).message).toMatch(pattern);
    return;
  }
  throw new Error('Expected function to throw BackupValidationError');
}

describe('validateBackup / parseBackup', () => {
  it('accepts a minimal backup and fills in defaults', () => {
    const data = parseBackup(JSON.stringify(rawBackup()));

    expect(data.hunter).toEqual({
      level: 1,
      xp: 0,
      totalXp: 0,
      rank: 'E',
      stats: STATS,
      statPoints: 0,
    });
    expect(data.habits).toEqual([]);
    expect(data.completions).toEqual([]);
    expect(data.shadows).toEqual([]);
    expect(data.gates).toEqual([]);
    expect(data.gateProgress).toEqual([]);
    expect(data.gateKeys).toEqual([]);
    expect(data.skills).toEqual({ unlockedSkills: [], allocatedPoints: 0, availablePoints: 0 });
    expect(data.dismissedShadowHabitIds).toEqual([]);
    expect(data.bonusQuests).toEqual({
      focusStats: [],
      acceptedTemplateIds: [],
      dismissedTemplateIds: [],
      notifiedTemplateIds: [],
    });
  });

  it('accepts the current backup version and rejects unsupported or malformed versions', () => {
    expect(validateBackup(rawBackup({ version: BACKUP_VERSION })).hunter.level).toBe(1);

    expectValidationError(
      () => validateBackup(rawBackup({ version: '2.0.0' })),
      /version "2\.0\.0" is not supported/,
    );
    expectValidationError(() => validateBackup(rawBackup({ version: 1 })), /version must be a string/);
  });

  it('validates and deduplicates released shadow quest ids', () => {
    const data = validateBackup(
      rawBackup({ dismissedShadowHabitIds: ['habit-1', 'habit-1', 'habit-2'] }),
    );
    expect(data.dismissedShadowHabitIds).toEqual(['habit-1', 'habit-2']);

    expectValidationError(
      () => validateBackup(rawBackup({ dismissedShadowHabitIds: 'habit-1' })),
      /dismissedShadowHabitIds must be an array/,
    );
    expectValidationError(
      () => validateBackup(rawBackup({ dismissedShadowHabitIds: [''] })),
      /dismissedShadowHabitIds\[0\] must not be empty/,
    );
  });

  describe('bonus quest state', () => {
    it('normalizes missing, null and duplicate bonus quest state', () => {
      expect(validateBackup(rawBackup({ bonusQuests: null })).bonusQuests).toEqual({
        focusStats: [],
        acceptedTemplateIds: [],
        dismissedTemplateIds: [],
        notifiedTemplateIds: [],
      });

      const data = validateBackup(
        rawBackup({
          bonusQuests: {
            focusStats: ['SENSE', 'INT', 'SENSE'],
            acceptedTemplateIds: ['bonus-a', 'bonus-a', 'future-template-id'],
            dismissedTemplateIds: ['bonus-b', 'bonus-b'],
            notifiedTemplateIds: ['bonus-a', 'bonus-b', 'bonus-b'],
          },
        }),
      );
      expect(data.bonusQuests).toEqual({
        focusStats: ['INT', 'SENSE'],
        acceptedTemplateIds: ['bonus-a', 'future-template-id'],
        dismissedTemplateIds: ['bonus-b'],
        notifiedTemplateIds: ['bonus-a', 'bonus-b'],
      });
    });

    it.each([
      ['a non-object', 'INT', /bonusQuests must be an object/],
      ['non-array focus stats', { focusStats: 'INT' }, /bonusQuests\.focusStats must be an array/],
      ['an invalid focus stat', { focusStats: ['INT', 'LUCK'] }, /bonusQuests\.focusStats\[1\] must be one of/],
      ['non-array accepted ids', { acceptedTemplateIds: 'bonus-a' }, /bonusQuests\.acceptedTemplateIds must be an array/],
      ['empty dismissed ids', { dismissedTemplateIds: [''] }, /bonusQuests\.dismissedTemplateIds\[0\] must not be empty/],
      ['non-string notified ids', { notifiedTemplateIds: [42] }, /bonusQuests\.notifiedTemplateIds\[0\] must be a string/],
    ])('rejects bonus quest state with %s', (_label, bonusQuests, pattern) => {
      expectValidationError(() => validateBackup(rawBackup({ bonusQuests })), pattern);
    });

    it('rejects an offer that is both accepted and dismissed', () => {
      expectValidationError(
        () =>
          validateBackup(
            rawBackup({
              bonusQuests: {
                focusStats: ['INT'],
                acceptedTemplateIds: ['bonus-a'],
                dismissedTemplateIds: ['bonus-a'],
                notifiedTemplateIds: [],
              },
            }),
          ),
        /bonusQuests\.dismissedTemplateIds must not include accepted offers/,
      );
    });
  });

  it('always derives level, XP-into-level and rank from totalXp', () => {
    // 15000 total XP -> rank A; values below are deliberately inconsistent and must be ignored.
    const data = validateBackup(
      rawBackup({
        hunter: {
          totalXp: 15_000,
          level: 999,
          xp: 5,
          rank: 'E',
          stats: { ...STATS },
          statPoints: 3,
        },
      }),
    );

    expect(data.hunter.rank).toBe('A');
    expect(data.hunter.level).toBe(28);
    expect(data.hunter.level).toBeLessThan(999);
    expect(data.hunter.xp).toBeGreaterThanOrEqual(0);
    expect(data.hunter.statPoints).toBe(3);
  });

  it('rejects text that is not valid JSON', () => {
    expectValidationError(() => parseBackup('{not json'), /not valid JSON/i);
  });

  it.each([
    ['null', null],
    ['an array', []],
    ['a string', 'backup'],
    ['a number', 42],
  ])('rejects %s', (_label, value) => {
    expectValidationError(() => validateBackup(value), /not a Solo Leveling Habit Tracker backup/i);
  });

  it('rejects objects missing hunter or habits', () => {
    expectValidationError(
      () => validateBackup({ habits: [] }),
      /missing hunter or habits/i,
    );
    expectValidationError(
      () => validateBackup({ hunter: rawBackup().hunter }),
      /missing hunter or habits/i,
    );
  });

  describe('hunter validation', () => {
    it.each([
      ['negative', -1],
      ['non-integer', 1.5],
      ['too large', 1_000_000_001],
      ['a string', '100'],
    ])('rejects totalXp that is %s', (_label, totalXp) => {
      expectValidationError(
        () => validateBackup(rawBackup({ hunter: { totalXp, stats: { ...STATS }, statPoints: 0 } })),
        /hunter\.totalXp/,
      );
    });

    it('rejects missing stats and negative stat points', () => {
      expectValidationError(
        () => validateBackup(rawBackup({ hunter: { totalXp: 0, stats: { STR: 10 }, statPoints: 0 } })),
        /hunter\.stats\.AGI/,
      );
      expectValidationError(
        () => validateBackup(rawBackup({ hunter: { totalXp: 0, stats: { ...STATS }, statPoints: -1 } })),
        /hunter\.statPoints/,
      );
    });

    it('rejects NaN and Infinity', () => {
      expectValidationError(
        () => validateBackup(rawBackup({ hunter: { totalXp: Number.NaN, stats: { ...STATS }, statPoints: 0 } })),
        /finite number/,
      );
      expectValidationError(
        () => validateBackup(rawBackup({ hunter: { totalXp: 0, stats: { ...STATS, STR: Infinity }, statPoints: 0 } })),
        /finite number/,
      );
    });
  });

  describe('habits validation and normalization', () => {
    it('applies difficulty XP, active flag and streak defaults', () => {
      const data = validateBackup(
        rawBackup({
          habits: [
            rawHabit({ difficulty: 'Hard', currentStreak: 4 }),
            rawHabit({ id: 'habit-2', difficulty: 'S-Rank', xpReward: 123, isActive: false }),
          ],
        }),
      );

      const [first, second] = data.habits;
      expect(first.xpReward).toBe(50); // DIFFICULTY_XP.Hard
      expect(first.isActive).toBe(true);
      expect(first.currentStreak).toBe(4);
      expect(first.longestStreak).toBe(4); // at least currentStreak
      expect(first.lastCompletedAt).toBeNull();
      expect(first.description).toBe('Run 5k');
      expect(first.updatedAt).toBe(first.createdAt);
      expect(first.completions).toEqual([]);

      expect(second.xpReward).toBe(123);
      expect(second.isActive).toBe(false);
      expect(second.longestStreak).toBe(0);
    });

    it('clamps longestStreak up to currentStreak but keeps larger values', () => {
      const data = validateBackup(
        rawBackup({
          habits: [
            rawHabit({ currentStreak: 9, longestStreak: 3 }),
            rawHabit({ id: 'habit-2', currentStreak: 2, longestStreak: 30 }),
          ],
        }),
      );
      expect(data.habits[0].longestStreak).toBe(9);
      expect(data.habits[1].longestStreak).toBe(30);
    });

    it('deduplicates and sorts habit completion timestamps descending', () => {
      const data = validateBackup(
        rawBackup({
          habits: [rawHabit({ completions: [100, 300, 200, 300, 100] })],
        }),
      );
      expect(data.habits[0].completions).toEqual([300, 200, 100]);
    });

    it('defaults description to an empty string and keeps an explicit one', () => {
      const data = validateBackup(rawBackup({ habits: [rawHabit({ description: undefined })] }));
      expect(data.habits[0].description).toBe('');
    });

    it('accepts every repeat schedule and normalizes optional deadlines', () => {
      const deadline = new Date(2026, 5, 20, 18, 30).getTime();
      const data = validateBackup(
        rawBackup({
          habits: [
            rawHabit({ id: 'h-daily', frequency: 'Daily' }),
            rawHabit({ id: 'h-mwf', frequency: 'MWF', deadline }),
            rawHabit({ id: 'h-tths', frequency: 'TTHS', deadline: null }),
            rawHabit({ id: 'h-weekly', frequency: 'Weekly' }),
            rawHabit({ id: 'h-bimonthly', frequency: 'BiMonthly' }),
          ],
        }),
      );

      expect(data.habits.map((habit) => habit.frequency)).toEqual([
        'Daily',
        'MWF',
        'TTHS',
        'Weekly',
        'BiMonthly',
      ]);
      expect(data.habits[0].deadline).toBeNull(); // legacy backups without a deadline
      expect(data.habits[1].deadline).toBe(deadline);
      expect(data.habits[2].deadline).toBeNull();
      expect(data.habits[3].deadline).toBeNull();
      expect(data.habits[4].deadline).toBeNull();
    });

    it('accepts chain lengths on supported schedules and normalizes missing or null values', () => {
      const data = validateBackup(
        rawBackup({
          habits: [
            rawHabit({ id: 'h-daily', frequency: 'Daily', chainLength: 2 }),
            rawHabit({ id: 'h-mwf', frequency: 'MWF', chainLength: 3 }),
            rawHabit({ id: 'h-tths', frequency: 'TTHS', chainLength: null }),
            rawHabit({ id: 'h-weekly', frequency: 'Weekly' }),
            rawHabit({ id: 'h-bimonthly', frequency: 'BiMonthly' }),
          ],
        }),
      );

      expect(data.habits.map((habit) => habit.chainLength)).toEqual([2, 3, null, null, null]);
    });

    it.each([
      ['invalid difficulty', { difficulty: 'Impossible' }, /habits\[0\]\.difficulty/],
      ['chain length 1', { chainLength: 1 }, /habits\[0\]\.chainLength/],
      ['chain length 4', { chainLength: 4 }, /habits\[0\]\.chainLength/],
      ['non-integer chain length', { chainLength: 2.5 }, /habits\[0\]\.chainLength/],
      ['string chain length', { chainLength: '3' }, /habits\[0\]\.chainLength/],
      ['chain on a Weekly quest', { frequency: 'Weekly', chainLength: 2 }, /habits\[0\]\.chainLength/],
      ['chain on a BiMonthly quest', { frequency: 'BiMonthly', chainLength: 3 }, /habits\[0\]\.chainLength/],
      ['invalid frequency', { frequency: 'Monthly' }, /habits\[0\]\.frequency/],
      ['invalid stat', { stat: 'LUCK' }, /habits\[0\]\.stat/],
      ['invalid deadline type', { deadline: 'tomorrow' }, /habits\[0\]\.deadline/],
      ['negative deadline', { deadline: -1 }, /habits\[0\]\.deadline/],
      ['non-finite deadline', { deadline: Number.POSITIVE_INFINITY }, /habits\[0\]\.deadline/],
      ['empty name', { name: '   ' }, /habits\[0\]\.name/],
      ['name too long', { name: 'x'.repeat(101) }, /habits\[0\]\.name/],
      ['missing id', { id: undefined }, /habits\[0\]\.id/],
      ['missing createdAt', { createdAt: undefined }, /habits\[0\]\.createdAt/],
      ['negative createdAt', { createdAt: -5 }, /habits\[0\]\.createdAt/],
      ['non-integer xpReward', { xpReward: 1.5 }, /habits\[0\]\.xpReward/],
      ['xpReward too large', { xpReward: 1_000_001 }, /habits\[0\]\.xpReward/],
      ['negative currentStreak', { currentStreak: -1 }, /habits\[0\]\.currentStreak/],
      ['non-boolean isActive', { isActive: 'yes' }, /habits\[0\]\.isActive/],
      ['invalid completion timestamp', { completions: [1, 'soon'] }, /habits\[0\]\.completions\[1\]/],
    ])('rejects a habit with %s', (_label, overrides, pattern) => {
      expectValidationError(() => validateBackup(rawBackup({ habits: [rawHabit(overrides)] })), pattern);
    });

    it('rejects duplicate habit ids across entries', () => {
      expectValidationError(
        () => validateBackup(rawBackup({ habits: [rawHabit(), rawHabit({ name: 'Duplicate' })] })),
        /habits\[1\]\.id duplicates another quest id/,
      );
    });

    it('rejects more than the maximum number of habits', () => {
      const habits = Array.from({ length: 501 }, (_, i) => rawHabit({ id: `h-${i}` }));
      expectValidationError(() => validateBackup(rawBackup({ habits })), /too many entries \(max 500\)/);
    });

    it('rejects non-array habits', () => {
      expectValidationError(() => validateBackup(rawBackup({ habits: {} })), /habits must be an array/);
    });
  });

  describe('completions validation', () => {
    const validCompletion = (overrides: Record<string, unknown> = {}) => ({
      id: 'completion-1',
      habitId: 'habit-1',
      completedAt: 1_700_000_100_000,
      xpGained: 25,
      streakAtCompletion: 1,
      ...overrides,
    });

    it('keeps completion records for existing quests', () => {
      const data = validateBackup(
        rawBackup({ habits: [rawHabit()], completions: [validCompletion()] }),
      );
      expect(data.completions).toEqual([validCompletion()]);
    });

    it('drops legacy orphaned completions without quest snapshots', () => {
      const data = validateBackup(
        rawBackup({
          habits: [rawHabit()],
          completions: [
            validCompletion(),
            validCompletion({ id: 'completion-2', habitId: 'deleted-habit' }),
          ],
        }),
      );
      expect(data.completions.map((c) => c.id)).toEqual(['completion-1']);
    });

    it('keeps completions for deleted quests when quest snapshots are present', () => {
      const snapshot = { habitName: 'Old Quest', difficulty: 'Hard', stat: 'INT' };
      const data = validateBackup(
        rawBackup({
          habits: [],
          completions: [validCompletion({ habitId: 'deleted-habit', ...snapshot })],
        }),
      );
      expect(data.completions).toEqual([validCompletion({ habitId: 'deleted-habit', ...snapshot })]);
    });

    it('validates snapshot fields and ignores explicit nulls', () => {
      const data = validateBackup(
        rawBackup({
          habits: [rawHabit()],
          completions: [
            validCompletion({ habitName: null, difficulty: null, stat: null }),
            validCompletion({ id: 'c2', habitName: 'Quest', difficulty: 'Easy', stat: 'VIT' }),
          ],
        }),
      );
      expect(data.completions[0]).toEqual(validCompletion());
      expect(data.completions[1]).toMatchObject({ habitName: 'Quest', difficulty: 'Easy', stat: 'VIT' });

      expectValidationError(
        () =>
          validateBackup(
            rawBackup({
              habits: [rawHabit()],
              completions: [validCompletion({ difficulty: 'Impossible' })],
            }),
          ),
        /completions\[0\]\.difficulty/,
      );
      expectValidationError(
        () =>
          validateBackup(
            rawBackup({
              habits: [rawHabit()],
              completions: [validCompletion({ stat: 'LUCK' })],
            }),
          ),
        /completions\[0\]\.stat/,
      );
      expectValidationError(
        () =>
          validateBackup(
            rawBackup({
              habits: [rawHabit()],
              completions: [validCompletion({ habitName: '' })],
            }),
          ),
        /completions\[0\]\.habitName/,
      );
    });

    it('round-trips chain stage metadata and ignores explicit nulls', () => {
      const data = validateBackup(
        rawBackup({
          habits: [rawHabit({ frequency: 'Daily', chainLength: 2 })],
          completions: [
            validCompletion({ id: 'c1', chainStage: 1, chainSize: 2 }),
            validCompletion({ id: 'c2', xpGained: 37, chainStage: 2, chainSize: 2, chainBonus: 12 }),
            validCompletion({ id: 'c3', chainStage: null, chainSize: null, chainBonus: null }),
          ],
        }),
      );

      expect(data.completions[0]).toMatchObject({ chainStage: 1, chainSize: 2 });
      expect(data.completions[0].chainBonus).toBeUndefined();
      expect(data.completions[1]).toMatchObject({ chainStage: 2, chainSize: 2, chainBonus: 12 });
      expect(data.completions[2].chainStage).toBeUndefined();
      expect(data.completions[2].chainSize).toBeUndefined();
      expect(data.completions[2].chainBonus).toBeUndefined();
    });

    it.each([
      ['a stage without a size', { chainStage: 1 }, /completions\[0\]\.chainSize is required/],
      ['a size without a stage', { chainSize: 2 }, /completions\[0\]\.chainStage is required/],
      ['a bonus without stage metadata', { chainBonus: 12 }, /completions\[0\]\.chainStage is required/],
      ['a stage below 1', { chainStage: 0, chainSize: 2 }, /completions\[0\]\.chainStage/],
      ['a non-integer stage', { chainStage: 1.5, chainSize: 2 }, /completions\[0\]\.chainStage/],
      ['a stage greater than its size', { chainStage: 3, chainSize: 2 }, /completions\[0\]\.chainStage must not be greater/],
      ['a size of 4', { chainStage: 1, chainSize: 4 }, /completions\[0\]\.chainSize/],
      ['a negative bonus', { chainStage: 2, chainSize: 2, chainBonus: -1 }, /completions\[0\]\.chainBonus/],
    ])('rejects a completion with %s', (_label, overrides, pattern) => {
      expectValidationError(
        () => validateBackup(rawBackup({ habits: [rawHabit()], completions: [validCompletion(overrides)] })),
        pattern,
      );
    });

    it('rejects duplicate completion ids even if one is orphaned', () => {
      expectValidationError(
        () =>
          validateBackup(
            rawBackup({
              habits: [],
              completions: [validCompletion(), validCompletion({ habitId: 'other' })],
            }),
          ),
        /completions\[1\]\.id duplicates another completion id/,
      );
    });

    it.each([
      ['negative xpGained', { xpGained: -1 }, /completions\[0\]\.xpGained/],
      ['missing completedAt', { completedAt: undefined }, /completions\[0\]\.completedAt/],
      ['negative streakAtCompletion', { streakAtCompletion: -2 }, /completions\[0\]\.streakAtCompletion/],
      ['missing habitId', { habitId: '' }, /completions\[0\]\.habitId/],
    ])('rejects a completion with %s', (_label, overrides, pattern) => {
      expectValidationError(
        () => validateBackup(rawBackup({ habits: [rawHabit()], completions: [validCompletion(overrides)] })),
        pattern,
      );
    });
  });

  describe('shadows validation', () => {
    const validShadow = (overrides: Record<string, unknown> = {}) => ({
      id: 'shadow-1',
      habitId: 'habit-1',
      habitName: 'Morning Run',
      stat: 'STR',
      level: 1,
      totalCompletions: 7,
      extractedAt: 1_700_000_200_000,
      rank: 'E',
      ...overrides,
    });

    it('keeps valid shadows', () => {
      const data = validateBackup(rawBackup({ shadows: [validShadow()] }));
      expect(data.shadows).toEqual([validShadow()]);
    });

    it('rejects duplicate shadow ids and duplicate shadows per quest', () => {
      expectValidationError(
        () => validateBackup(rawBackup({ shadows: [validShadow(), validShadow({ habitId: 'other' })] })),
        /shadows\[1\]\.id duplicates another shadow id/,
      );
      expectValidationError(
        () => validateBackup(rawBackup({ shadows: [validShadow(), validShadow({ id: 'shadow-2' })] })),
        /shadows\[1\]\.habitId duplicates a shadow for the same quest/,
      );
    });

    it.each([
      ['level below 1', { level: 0 }, /shadows\[0\]\.level/],
      ['invalid rank', { rank: 'Z' }, /shadows\[0\]\.rank/],
      ['invalid stat', { stat: 'MANA' }, /shadows\[0\]\.stat/],
      ['negative completions', { totalCompletions: -1 }, /shadows\[0\]\.totalCompletions/],
    ])('rejects a shadow with %s', (_label, overrides, pattern) => {
      expectValidationError(() => validateBackup(rawBackup({ shadows: [validShadow(overrides)] })), pattern);
    });
  });

  describe('gates, progress and keys', () => {
    const rawObjective = (overrides: Record<string, unknown> = {}) => ({
      id: 'objective-1',
      type: 'complete_quests',
      target: 3,
      current: 0,
      description: 'Complete 3 quests',
      ...overrides,
    });

    const rawGate = (overrides: Record<string, unknown> = {}) => ({
      id: 'gate-1',
      name: 'Daily Gate',
      description: 'A daily gate',
      type: 'daily',
      difficulty: 'Normal',
      objectives: [rawObjective()],
      rewards: [{ type: 'xp', amount: 100, description: '+100 XP' }],
      timeLimit: 86_400_000,
      cooldown: 0,
      spawnedAt: 1_700_000_000_000,
      expiresAt: 1_700_086_400_000,
      ...overrides,
    });

    it('normalizes gates and mirrors objective progress from gateProgress', () => {
      const data = validateBackup(
        rawBackup({
          gates: [rawGate({ objectives: [rawObjective({ current: 1 })] })],
          gateProgress: [
            {
              gateId: 'gate-1',
              objectives: [rawObjective({ current: 2 })],
              startedAt: 1_700_000_050_000,
              lastUpdated: 1_700_000_060_000,
            },
          ],
        }),
      );

      expect(data.gates[0].completedAt).toBeNull();
      expect(data.gates[0].claimedAt).toBeNull();
      expect(data.gates[0].isActive).toBe(true);
      expect(data.gates[0].icon).toBe('🚪');
      expect(data.gates[0].requirements).toEqual({});
      expect(data.gateProgress).toHaveLength(1);
      expect(data.gateProgress[0].gateId).toBe('gate-1');
      expect(data.gateProgress[0].objectives[0].current).toBe(2);
      expect(data.gateProgress[0].startedAt).toBe(1_700_000_050_000);
    });

    it('creates progress for gates missing from gateProgress', () => {
      const data = validateBackup(rawBackup({ gates: [rawGate()] }));
      expect(data.gateProgress).toHaveLength(1);
      expect(data.gateProgress[0].gateId).toBe('gate-1');
      expect(data.gateProgress[0].objectives[0].current).toBe(0);
      expect(data.gateProgress[0].startedAt).toBe(1_700_000_000_000);
    });

    it('drops progress for gates not present in the backup', () => {
      const data = validateBackup(
        rawBackup({
          gates: [rawGate()],
          gateProgress: [{ gateId: 'ghost-gate', objectives: [rawObjective({ current: 3 })] }],
        }),
      );
      expect(data.gateProgress.map((p) => p.gateId)).toEqual(['gate-1']);
      expect(data.gateProgress[0].objectives[0].current).toBe(0);
    });

    it('clamps objective progress to the target', () => {
      const data = validateBackup(
        rawBackup({
          gates: [rawGate()],
          gateProgress: [
            { gateId: 'gate-1', objectives: [rawObjective({ current: 99 })] },
          ],
        }),
      );
      expect(data.gateProgress[0].objectives[0].current).toBe(3);
    });

    it('rejects duplicate progress records for the same gate', () => {
      expectValidationError(
        () =>
          validateBackup(
            rawBackup({
              gates: [rawGate()],
              gateProgress: [
                { gateId: 'gate-1', objectives: [] },
                { gateId: 'gate-1', objectives: [] },
              ],
            }),
          ),
        /gateProgress\[1\]\.gateId duplicates progress for another gate/,
      );
    });

    it.each([
      ['expiry before spawn', { expiresAt: 1_699_999_999_999 }, /gates\[0\]\.expiresAt/],
      ['invalid type', { type: 'raid' }, /gates\[0\]\.type/],
      ['invalid difficulty', { difficulty: 'Easy' }, /gates\[0\]\.difficulty/],
      ['invalid reward type', { rewards: [{ type: 'gold', amount: 1, description: '' }] }, /gates\[0\]\.rewards\[0\]\.type/],
      ['negative reward amount', { rewards: [{ type: 'xp', amount: -5, description: '' }] }, /gates\[0\]\.rewards\[0\]\.amount/],
      ['objective target of zero', { objectives: [rawObjective({ target: 0 })] }, /gates\[0\]\.objectives\[0\]\.target/],
      ['invalid objective type', { objectives: [rawObjective({ type: 'fly' })] }, /gates\[0\]\.objectives\[0\]\.type/],
      ['duplicate objective ids', { objectives: [rawObjective(), rawObjective()] }, /gates\[0\]\.objectives\[1\]\.id duplicates/],
    ])('rejects a gate with %s', (_label, overrides, pattern) => {
      expectValidationError(() => validateBackup(rawBackup({ gates: [rawGate(overrides)] })), pattern);
    });

    it('rejects duplicate gate ids', () => {
      expectValidationError(
        () => validateBackup(rawBackup({ gates: [rawGate(), rawGate({ name: 'Second' })] })),
        /gates\[1\]\.id duplicates another gate id/,
      );
    });

    it('validates gate keys', () => {
      const key = {
        id: 'key-1',
        name: 'Gate Key',
        gateType: 'special',
        rarity: 'Rare',
        obtainedAt: 1_700_000_000_000,
      };
      const data = validateBackup(rawBackup({ gateKeys: [key] }));
      expect(data.gateKeys).toEqual([{ ...key, description: '', usedAt: null }]);

      expectValidationError(
        () => validateBackup(rawBackup({ gateKeys: [{ ...key, rarity: 'Mythic' }] })),
        /gateKeys\[0\]\.rarity/,
      );
      expectValidationError(
        () => validateBackup(rawBackup({ gateKeys: [key, { ...key }] })),
        /gateKeys\[1\]\.id duplicates another gate key id/,
      );
    });
  });

  describe('skills validation', () => {
    it('defaults and deduplicates unlocked skills', () => {
      const data = validateBackup(
        rawBackup({ skills: { unlockedSkills: ['iron_will', 'iron_will', 'body_hardening'] } }),
      );
      expect(data.skills).toEqual({
        unlockedSkills: ['iron_will', 'body_hardening'],
        allocatedPoints: 2, // iron_will (1) + body_hardening (1)
        availablePoints: 0,
      });
    });

    it('reconciles allocated and available points with the hunter state', () => {
      const data = validateBackup(
        rawBackup({
          hunter: { totalXp: 0, stats: { ...STATS }, statPoints: 4 },
          skills: {
            unlockedSkills: ['iron_will', 'juggernaut'], // costs 1 + 2
            allocatedPoints: 99,
            availablePoints: 999,
          },
        }),
      );
      expect(data.skills).toEqual({
        unlockedSkills: ['iron_will', 'juggernaut'],
        allocatedPoints: 3,
        availablePoints: 4,
      });
    });

    it('rejects unknown skill ids', () => {
      expectValidationError(
        () => validateBackup(rawBackup({ skills: { unlockedSkills: ['iron_will', 'not_a_skill'] } })),
        /skills\.unlockedSkills\[1\].*not a known skill id/,
      );
    });

    it('rejects malformed skills data', () => {
      expectValidationError(
        () => validateBackup(rawBackup({ skills: { unlockedSkills: 'iron_will' } })),
        /skills\.unlockedSkills must be an array/,
      );
      expectValidationError(
        () => validateBackup(rawBackup({ skills: { unlockedSkills: [''] } })),
        /skills\.unlockedSkills\[0\] must not be empty/,
      );
      expectValidationError(
        () => validateBackup(rawBackup({ skills: { allocatedPoints: -1 } })),
        /skills\.allocatedPoints/,
      );
    });
  });
});

describe('createBackup', () => {
  const data: BackupData = {
    hunter: { level: 1, xp: 0, totalXp: 0, rank: 'E', stats: { ...STATS }, statPoints: 0 },
    habits: [],
    completions: [],
    shadows: [],
    gates: [],
    gateProgress: [],
    gateKeys: [],
    skills: { unlockedSkills: ['iron_will'], allocatedPoints: 1, availablePoints: 0 },
    dismissedShadowHabitIds: [],
    bonusQuests: {
      focusStats: ['INT'],
      acceptedTemplateIds: ['bonus-int-read-chapter'],
      dismissedTemplateIds: [],
      notifiedTemplateIds: ['bonus-int-read-chapter'],
    },
  };

  it('wraps data with a version and exportedAt timestamp', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0));
    try {
      const backup = createBackup(data);
      expect(backup.version).toBe(BACKUP_VERSION);
      expect(backup.exportedAt).toBe(Date.now());
      expect(backup.skills).toEqual(data.skills);
      expect('hunter' in backup).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('returns a plain deep copy that does not share references with the input', () => {
    const backup = createBackup(data);
    backup.skills.unlockedSkills.push('mutated');
    backup.hunter.stats.STR = 999;
    expect(data.skills.unlockedSkills).toEqual(['iron_will']);
    expect(data.hunter.stats.STR).toBe(10);
  });

  it('round-trips through JSON and parseBackup', () => {
    const backup = createBackup(data);
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed).toEqual(data);
  });
});
