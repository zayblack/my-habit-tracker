import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useShadowsStore } from '../shadows';
import type { Habit, HunterRank, StatType } from '../../types';

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  const completions = overrides.completions ?? Array.from({ length: 7 }, (_, i) => 1_700_000_000_000 + i);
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
    currentStreak: 7,
    longestStreak: 7,
    lastCompletedAt: null,
    ...overrides,
    completions,
  };
}

function completionsOf(count: number): number[] {
  return Array.from({ length: count }, (_, i) => 1_700_000_000_000 + i);
}

function setup() {
  setActivePinia(createPinia());
  return useShadowsStore();
}

describe('useShadowsStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  describe('extractShadow', () => {
    it('refuses to extract below a 7-day streak', () => {
      const store = setup();
      expect(store.extractShadow(makeHabit({ currentStreak: 6 }))).toBeNull();
      expect(store.extractShadow(makeHabit({ currentStreak: 0 }))).toBeNull();
      expect(store.shadows).toEqual([]);
    });

    it('extracts a shadow at exactly a 7-day streak', () => {
      const store = setup();
      const shadow = store.extractShadow(makeHabit({ currentStreak: 7 }));

      expect(shadow).not.toBeNull();
      expect(shadow).toMatchObject({
        habitId: 'habit-1',
        habitName: 'Morning Run',
        stat: 'STR',
        level: 1,
        totalCompletions: 7,
        rank: 'E',
      });
      expect(shadow!.id).toMatch(/^\d+-[a-z0-9]+$/);
      expect(store.shadows).toEqual([shadow]);
      expect(store.totalShadows).toBe(1);
    });

    it('computes level from the streak in whole weeks', () => {
      const store = setup();
      const shadow = store.extractShadow(makeHabit({ currentStreak: 20, completions: completionsOf(20) }));
      expect(shadow?.level).toBe(2); // floor(20 / 7)

      const shadow2 = store.extractShadow(
        makeHabit({ id: 'habit-2', currentStreak: 27, completions: completionsOf(14) }),
      );
      expect(shadow2?.level).toBe(3); // floor(27 / 7)
    });

    it('only allows one shadow per habit', () => {
      const store = setup();
      const habit = makeHabit({ currentStreak: 14 });
      expect(store.extractShadow(habit)).not.toBeNull();
      expect(store.extractShadow(habit)).toBeNull();
      expect(store.totalShadows).toBe(1);
    });

    it('puts the newest shadow first', () => {
      const store = setup();
      store.extractShadow(makeHabit({ id: 'a', name: 'A' }));
      store.extractShadow(makeHabit({ id: 'b', name: 'B' }));
      expect(store.shadows.map((s) => s.habitId)).toEqual(['b', 'a']);
    });

    it.each([
      ['E', 7],
      ['E', 19],
      ['D', 20],
      ['D', 49],
      ['C', 50],
      ['C', 99],
      ['B', 100],
      ['B', 199],
      ['A', 200],
      ['A', 499],
      ['S', 500],
      ['S', 900],
    ] as [HunterRank, number][])('assigns rank %s for %i total completions', (rank, total) => {
      const store = setup();
      const shadow = store.extractShadow(
        makeHabit({
          id: `habit-${total}`,
          currentStreak: 7,
          completions: completionsOf(total),
        }),
      );
      expect(shadow?.totalCompletions).toBe(total);
      expect(shadow?.rank).toBe(rank);
    });
  });

  describe('upgradeShadow / dismissShadow', () => {
    it('upgrades level and recalculates rank from total completions', () => {
      const store = setup();
      const shadow = store.extractShadow(
        makeHabit({ currentStreak: 7, completions: completionsOf(19) }),
      )!;
      expect(shadow.rank).toBe('E');
      expect(shadow.level).toBe(1);

      // Even without changing totalCompletions, upgrade bumps the level
      store.upgradeShadow(shadow.id);
      expect(shadow.level).toBe(2);
      expect(shadow.rank).toBe('E');

      shadow.totalCompletions = 50;
      store.upgradeShadow(shadow.id);
      expect(shadow.level).toBe(3);
      expect(shadow.rank).toBe('C');
    });

    it('ignores upgrades for unknown shadows', () => {
      const store = setup();
      expect(() => store.upgradeShadow('missing')).not.toThrow();
    });

    it('dismisses a shadow by id and ignores unknown ids', () => {
      const store = setup();
      const shadow = store.extractShadow(makeHabit())!;
      store.dismissShadow('missing');
      expect(store.totalShadows).toBe(1);
      store.dismissShadow(shadow.id);
      expect(store.shadows).toEqual([]);
      expect(store.totalShadows).toBe(0);
    });
  });

  describe('projections', () => {
    function shadowFor(habitId: string, stat: StatType, completions: number) {
      return makeHabit({
        id: habitId,
        name: habitId,
        stat,
        currentStreak: 7,
        completions: completionsOf(completions),
      });
    }

    it('groups shadows by rank and stat', () => {
      const store = setup();
      store.extractShadow(shadowFor('e-shadow', 'STR', 7));
      store.extractShadow(shadowFor('c-shadow', 'INT', 60));
      store.extractShadow(shadowFor('s-shadow', 'SENSE', 500));

      const byRank = store.shadowsByRank;
      expect(byRank.E.map((s) => s.habitId)).toEqual(['e-shadow']);
      expect(byRank.C.map((s) => s.habitId)).toEqual(['c-shadow']);
      expect(byRank.S.map((s) => s.habitId)).toEqual(['s-shadow']);
      expect(byRank.D).toEqual([]);
      expect(byRank.B).toEqual([]);
      expect(byRank.A).toEqual([]);

      const byStat = store.shadowsByStat;
      expect(byStat.STR.map((s) => s.habitId)).toEqual(['e-shadow']);
      expect(byStat.INT.map((s) => s.habitId)).toEqual(['c-shadow']);
      expect(byStat.SENSE.map((s) => s.habitId)).toEqual(['s-shadow']);
      expect(byStat.AGI).toEqual([]);
      expect(byStat.VIT).toEqual([]);
    });

    it('finds the highest-ranked shadow', () => {
      const store = setup();
      expect(store.highestRankShadow).toBeNull();

      store.extractShadow(shadowFor('e-shadow', 'STR', 7));
      expect(store.highestRankShadow?.habitId).toBe('e-shadow');

      store.extractShadow(shadowFor('c-shadow', 'INT', 60));
      expect(store.highestRankShadow?.habitId).toBe('c-shadow');

      store.extractShadow(shadowFor('a-shadow', 'AGI', 250));
      expect(store.highestRankShadow?.habitId).toBe('a-shadow');

      // Newest is not necessarily the highest rank
      store.extractShadow(shadowFor('d-shadow', 'VIT', 25));
      expect(store.highestRankShadow?.habitId).toBe('a-shadow');
    });
  });

  describe('load / persistence', () => {
    it('loads persisted shadows and returns detached copies', async () => {
      const store = setup();
      const shadow = store.extractShadow(makeHabit())!;

      const fresh = setup();
      expect(fresh.isLoaded).toBe(false);
      await fresh.load([shadow]);
      expect(fresh.isLoaded).toBe(true);
      expect(fresh.shadows).toEqual([shadow]);

      const snapshot = fresh.getPersistedShadows();
      snapshot.pop();
      expect(fresh.shadows).toHaveLength(1);
    });

    it('marks loaded without persisted data', async () => {
      const store = setup();
      await store.load();
      expect(store.isLoaded).toBe(true);
      expect(store.shadows).toEqual([]);
    });
  });
});
