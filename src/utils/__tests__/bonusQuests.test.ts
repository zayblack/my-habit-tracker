import { afterEach, describe, expect, it } from 'vitest';
import {
  ACTIVITY_WINDOW_DAYS,
  evaluateBonusRequirements,
  getActivityWindowStart,
  getCategoryActivity,
  getEligibleBonusQuests,
} from '../bonusQuests';
import { setDayStartHour } from '../dates';
import { isChainSupported } from '../chain';
import { BONUS_QUEST_TEMPLATES } from '../../data/bonusQuests';
import type { BonusQuestTemplate } from '../../data/bonusQuests';
import type { Habit, HabitCompletion, HunterRank, HunterState, StatType } from '../../types';

let sequence = 0;

function ts(year: number, month: number, day: number, hour = 12, minute = 0): number {
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
}

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  sequence++;
  return {
    id: `habit-${sequence}`,
    name: `Quest ${sequence}`,
    description: '',
    difficulty: 'Normal',
    frequency: 'Daily',
    stat: 'STR',
    deadline: null,
    chainLength: null,
    xpReward: 25,
    createdAt: 1,
    updatedAt: 1,
    isActive: true,
    currentStreak: 0,
    longestStreak: 0,
    lastCompletedAt: null,
    completions: [],
    ...overrides,
  };
}

function makeCompletion(
  habitId: string,
  completedAt: number,
  overrides: Partial<HabitCompletion> = {},
): HabitCompletion {
  sequence++;
  return {
    id: `completion-${sequence}`,
    habitId,
    completedAt,
    xpGained: 25,
    streakAtCompletion: 1,
    habitName: 'Quest',
    difficulty: 'Normal',
    stat: 'STR',
    ...overrides,
  };
}

function hunter(overrides: Partial<HunterState> = {}): Pick<HunterState, 'level' | 'rank' | 'stats'> {
  return {
    level: 1,
    rank: 'E',
    stats: { STR: 10, AGI: 10, INT: 10, VIT: 10, SENSE: 10 },
    ...overrides,
  };
}

const NOW = ts(2026, 6, 15, 12);

describe('bonus quest helpers', () => {
  afterEach(() => {
    setDayStartHour(0);
  });

  it('ships a valid catalog with three offers per focus category', () => {
    expect(BONUS_QUEST_TEMPLATES).toHaveLength(15);
    expect(new Set(BONUS_QUEST_TEMPLATES.map((item) => item.id)).size).toBe(15);

    const stats: StatType[] = ['STR', 'AGI', 'INT', 'VIT', 'SENSE'];
    for (const stat of stats) {
      const offers = BONUS_QUEST_TEMPLATES.filter((item) => item.stat === stat);
      expect(offers).toHaveLength(3);
      expect(offers[0].requirements).toEqual({});
      expect(offers[1].requirements.completions30d).toBeGreaterThan(0);
      expect(offers[2].requirements.bestStreak).toBeGreaterThan(0);
    }
    for (const item of BONUS_QUEST_TEMPLATES) {
      if (item.suggestedChainLength) {
        expect(isChainSupported(item.frequency)).toBe(true);
      }
    }
  });

  it('uses a rolling 30-logical-day activity window', () => {
    const start = getActivityWindowStart(NOW);
    expect(ACTIVITY_WINDOW_DAYS).toBe(30);
    expect(start).toBe(ts(2026, 5, 17, 0));

    const strHabit = makeHabit({ stat: 'STR' });
    const intHabit = makeHabit({ stat: 'INT' });
    const completions = [
      makeCompletion(strHabit.id, ts(2026, 5, 16, 23, 59), { stat: 'STR' }), // just before window
      makeCompletion(strHabit.id, ts(2026, 5, 17, 0, 0), { stat: 'STR' }), // first included instant
      makeCompletion(strHabit.id, ts(2026, 6, 15, 8), { stat: 'STR' }),
      makeCompletion(strHabit.id, ts(2026, 6, 15, 9), { stat: 'STR' }), // chain stages each count
      makeCompletion(intHabit.id, ts(2026, 6, 14, 8), { stat: 'INT' }), // other category
      makeCompletion(strHabit.id, ts(2026, 6, 15, 13), { stat: 'STR' }), // future
      makeCompletion('deleted-habit', ts(2026, 6, 10, 8), {
        habitName: 'Deleted Strength Quest',
        stat: 'STR',
      }), // snapshot from a deleted quest still counts
    ];

    const activity = getCategoryActivity('STR', [strHabit, intHabit], completions, NOW);
    expect(activity.completions30d).toBe(4);
  });

  it('honors the configured day rollover when computing the activity window', () => {
    setDayStartHour(4);
    // 02:00 on June 15 still belongs to logical June 14, so the window starts May 16 at 04:00.
    const earlyNow = ts(2026, 6, 15, 2);
    expect(getActivityWindowStart(earlyNow)).toBe(ts(2026, 5, 16, 4));

    const strHabit = makeHabit();
    const completions = [
      makeCompletion(strHabit.id, ts(2026, 5, 16, 3, 59)), // too old
      makeCompletion(strHabit.id, ts(2026, 5, 16, 4, 0)), // included
      makeCompletion(strHabit.id, ts(2026, 6, 14, 23)), // included
      makeCompletion(strHabit.id, ts(2026, 6, 15, 5)), // logical June 15 -> future relative to 02:00
    ];
    expect(getCategoryActivity('STR', [strHabit], completions, earlyNow).completions30d).toBe(2);
  });

  it('finds the best live streak in a category from active quests and full chains', () => {
    const daily = makeHabit({
      stat: 'STR',
      currentStreak: 99, // stale stored value must not be trusted
    });
    const chain = makeHabit({ stat: 'STR', chainLength: 3 });
    const inactive = makeHabit({ stat: 'STR', isActive: false });
    const otherStat = makeHabit({ stat: 'INT' });

    const completions: HabitCompletion[] = [
      makeCompletion(daily.id, ts(2026, 6, 13)),
      makeCompletion(daily.id, ts(2026, 6, 14)),
      makeCompletion(daily.id, ts(2026, 6, 15)),
      // Full chains on June 13 and 14, partial chain today: streak 2.
      makeCompletion(chain.id, ts(2026, 6, 13, 8)),
      makeCompletion(chain.id, ts(2026, 6, 13, 9)),
      makeCompletion(chain.id, ts(2026, 6, 13, 10)),
      makeCompletion(chain.id, ts(2026, 6, 14, 8)),
      makeCompletion(chain.id, ts(2026, 6, 14, 9)),
      makeCompletion(chain.id, ts(2026, 6, 14, 10)),
      makeCompletion(chain.id, ts(2026, 6, 15, 8)),
      // Inactive quest's long streak must be ignored.
      ...Array.from({ length: 10 }, (_, index) =>
        makeCompletion(inactive.id, ts(2026, 6, 6 + index)),
      ),
      // Other stat does not contribute.
      makeCompletion(otherStat.id, ts(2026, 6, 15), { stat: 'INT' }),
    ];

    const activity = getCategoryActivity('STR', [daily, chain, inactive, otherStat], completions, NOW);
    expect(activity.bestStreak).toBe(3);
    expect(activity.completions30d).toBe(20);
  });

  it('evaluates each requirement and ANDs them together', () => {
    const custom: BonusQuestTemplate = {
      id: 'custom',
      name: 'Custom',
      description: '',
      difficulty: 'Normal',
      frequency: 'Daily',
      stat: 'INT',
      requirements: {
        minLevel: 8,
        minRank: 'D',
        minStat: 20,
        completions30d: 20,
        bestStreak: 5,
      },
    };
    const context = {
      hunter: hunter({
        level: 8,
        rank: 'D',
        stats: { STR: 10, AGI: 10, INT: 20, VIT: 10, SENSE: 10 },
      }),
      habits: [],
      completions: [],
      now: NOW,
    };

    const met = evaluateBonusRequirements(custom, context, {
      stat: 'INT',
      completions30d: 20,
      bestStreak: 5,
    });
    expect(met.map((check) => check.key)).toEqual([
      'minLevel',
      'minRank',
      'minStat',
      'completions30d',
      'bestStreak',
    ]);
    expect(met.every((check) => check.met)).toBe(true);
    expect(met.map((check) => check.label)).toEqual([
      'Level 8+',
      'Rank D+',
      'Intelligence 20+',
      '20 Intelligence completions in 30 days',
      '5+ current streak in Intelligence',
    ]);

    const failed = evaluateBonusRequirements(
      custom,
      { ...context, hunter: hunter({ level: 8, rank: 'E', stats: { ...context.hunter.stats, INT: 19 } }) },
      { stat: 'INT', completions30d: 19, bestStreak: 4 },
    );
    const byKey = Object.fromEntries(failed.map((check) => [check.key, check]));
    expect(byKey.minLevel.met).toBe(true);
    expect(byKey.minRank.met).toBe(false);
    expect(byKey.minStat.met).toBe(false);
    expect(byKey.completions30d.met).toBe(false);
    expect(byKey.bestStreak.met).toBe(false);
  });

  it('treats rank thresholds as at-least comparisons', () => {
    const rankTemplate: BonusQuestTemplate = {
      id: 'rank',
      name: 'Ranked',
      description: '',
      difficulty: 'Normal',
      frequency: 'Daily',
      stat: 'STR',
      requirements: { minRank: 'C' },
    };
    const ranks: HunterRank[] = ['E', 'D', 'C', 'B', 'A', 'S'];
    const results = ranks.map((rank) =>
      evaluateBonusRequirements(rankTemplate, { hunter: hunter({ rank }), habits: [], completions: [] })[0]
        .met,
    );
    expect(results).toEqual([false, false, true, true, true, true]);
  });

  it('filters offers by focus category, requirements, and resolved offers', () => {
    const starterContext = {
      hunter: hunter(),
      habits: [],
      completions: [],
      now: NOW,
    };

    expect(getEligibleBonusQuests({ ...starterContext, focusStats: [] })).toEqual([]);
    const intOnly = getEligibleBonusQuests({ ...starterContext, focusStats: ['INT'] });
    expect(intOnly.map((offer) => offer.template.id)).toEqual(['bonus-int-read-chapter']);
    expect(intOnly[0].reasons).toEqual([]);

    const allStarters = getEligibleBonusQuests({
      ...starterContext,
      focusStats: ['STR', 'AGI', 'INT', 'VIT', 'SENSE'],
    });
    expect(allStarters).toHaveLength(5);
    expect(allStarters.every((offer) => Object.keys(offer.template.requirements).length === 0)).toBe(
      true,
    );

    expect(
      getEligibleBonusQuests({
        ...starterContext,
        focusStats: ['INT'],
        acceptedTemplateIds: ['bonus-int-read-chapter'],
      }),
    ).toEqual([]);
    expect(
      getEligibleBonusQuests({
        ...starterContext,
        focusStats: ['INT'],
        dismissedTemplateIds: ['bonus-int-read-chapter'],
      }),
    ).toEqual([]);
  });

  it('unlocks later tiers from progress and removes unresolved offers when activity drops', () => {
    const strength = makeHabit({ stat: 'STR' });
    const days = [11, 12, 13, 14, 15].map((day) => ts(2026, 6, day));
    const completions = days.map((day) => makeCompletion(strength.id, day));
    const context = {
      hunter: hunter({
        level: 3,
        stats: { STR: 12, AGI: 10, INT: 10, VIT: 10, SENSE: 10 },
      }),
      habits: [strength],
      completions,
      focusStats: ['STR'] as StatType[],
      now: NOW,
    };

    const offers = getEligibleBonusQuests(context);
    expect(offers.map((offer) => offer.template.id)).toEqual([
      'bonus-str-bodyweight-foundation',
      'bonus-str-progressive-overload',
    ]);
    expect(offers[1].reasons).toEqual([
      'Level 3+',
      'Strength 12+',
      '5 Strength completions in 30 days',
      '2+ current streak in Strength',
    ]);
    expect(offers[1].activity).toEqual({ stat: 'STR', completions30d: 5, bestStreak: 5 });

    // Undoing one completion drops completions to 4, so the unresolved intermediate offer locks again.
    const afterUndo = getEligibleBonusQuests({ ...context, completions: completions.slice(1) });
    expect(afterUndo.map((offer) => offer.template.id)).toEqual(['bonus-str-bodyweight-foundation']);

    // Dismissing or accepting the starter leaves only the eligible later tier.
    expect(
      getEligibleBonusQuests({ ...context, dismissedTemplateIds: ['bonus-str-bodyweight-foundation'] })
        .map((offer) => offer.template.id),
    ).toEqual(['bonus-str-progressive-overload']);
    expect(
      getEligibleBonusQuests({ ...context, acceptedTemplateIds: ['bonus-str-bodyweight-foundation'] })
        .map((offer) => offer.template.id),
    ).toEqual(['bonus-str-progressive-overload']);
  });
});
