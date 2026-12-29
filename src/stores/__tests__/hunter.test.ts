import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useHunterStore } from '../hunter';
import { calculateLevelFromXp, calculateLevelXpRequirement, getStatGainForLevel } from '../../utils/xp';

function setup() {
  setActivePinia(createPinia());
  return useHunterStore();
}

/** Total XP required to reach the start of `level`. */
function xpAtLevel(level: number): number {
  return calculateLevelXpRequirement(level);
}

describe('useHunterStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('starts with a fresh level 1 E-rank hunter', () => {
    const hunter = setup();
    expect(hunter.state).toEqual({
      level: 1,
      xp: 0,
      totalXp: 0,
      rank: 'E',
      stats: { STR: 10, AGI: 10, INT: 10, VIT: 10, SENSE: 10 },
      statPoints: 0,
    });
    expect(hunter.isLoaded).toBe(false);
    expect(hunter.xpProgress).toBe(0);
    expect(hunter.xpForNextLevel).toBe(282);
    expect(hunter.totalStatPoints).toBe(50);
  });

  it('adds XP without leveling up and records the pending animation', () => {
    const hunter = setup();
    const result = hunter.addXp(50, 'STR');

    expect(hunter.state.totalXp).toBe(50);
    expect(hunter.state.xp).toBe(50);
    expect(hunter.state.level).toBe(1);
    expect(hunter.state.statPoints).toBe(0);
    expect(result).toEqual({
      leveledUp: false,
      levelsGained: 0,
      rankUp: false,
      oldRank: 'E',
      newRank: 'E',
      statPoints: 0,
    });
    expect(hunter.pendingXpAnimation).toEqual({ amount: 50, stat: 'STR' });
  });

  it('levels up exactly when total XP reaches the threshold', () => {
    const hunter = setup();
    hunter.addXp(281);
    expect(hunter.state.level).toBe(1);
    expect(hunter.state.xp).toBe(281);
    expect(hunter.state.statPoints).toBe(0);

    const result = hunter.addXp(1);
    expect(hunter.state.totalXp).toBe(282);
    expect(hunter.state.level).toBe(2);
    expect(hunter.state.xp).toBe(0);
    expect(hunter.state.statPoints).toBe(1);
    expect(result.leveledUp).toBe(true);
    expect(result.levelsGained).toBe(1);
    expect(result.statPoints).toBe(1);
    expect(result.rankUp).toBe(false);
    expect(hunter.xpProgress).toBe(0);
    expect(hunter.xpForNextLevel).toBe(calculateLevelXpRequirement(3) - calculateLevelXpRequirement(2));
  });

  it('promotes rank at the 500 total XP threshold', () => {
    const hunter = setup();
    const result = hunter.addXp(500);

    expect(hunter.state.rank).toBe('D');
    expect(result.rankUp).toBe(true);
    expect(result.oldRank).toBe('E');
    expect(result.newRank).toBe('D');
    expect(hunter.rankProgress).toEqual({ current: 0, next: 1500, progress: 0 });
  });

  it('grants a bonus at level 10 and never takes points away on the next level-up', () => {
    const hunter = setup();
    // Start just below level 10
    hunter.addXp(xpAtLevel(10) - 1);
    expect(hunter.state.level).toBe(9);
    const startLevel = hunter.state.level;
    const startPoints = hunter.state.statPoints;

    // Level 9 -> 10 grants 1 base point + 2 milestone bonus
    hunter.addXp(1);
    expect(hunter.state.level).toBe(10);
    expect(hunter.state.statPoints - startPoints).toBe(3);

    // Level 10 -> 11 grants 1 point (and does not claw back the bonus)
    const pointsAt10 = hunter.state.statPoints;
    hunter.addXp(xpAtLevel(11) - xpAtLevel(10));
    expect(hunter.state.level).toBe(11);
    expect(hunter.state.statPoints - pointsAt10).toBe(1);
    expect(startLevel).toBe(9);
  });

  it('awards cumulative stat points for a multi-level jump', () => {
    const hunter = setup();
    const targetXp = 60_000;
    hunter.addXp(targetXp);
    const { level } = calculateLevelFromXp(targetXp);

    expect(hunter.state.level).toBe(level);
    expect(hunter.state.rank).toBe('S');
    expect(hunter.state.statPoints).toBe(getStatGainForLevel(level) - getStatGainForLevel(1));
    // Every level gained so far must have awarded at least one point
    expect(hunter.state.statPoints).toBeGreaterThanOrEqual(level - 1);
  });

  it('has a finite rankProgress at max rank', () => {
    const hunter = setup();
    hunter.addXp(50_000);
    expect(hunter.state.rank).toBe('S');
    expect(hunter.rankProgress).toEqual({ current: 0, next: 0, progress: 1 });
    hunter.addXp(25_000);
    expect(hunter.rankProgress).toEqual({ current: 25_000, next: 0, progress: 1 });
  });

  describe('removeXp', () => {
    it('reverses XP, level, rank and stat points when a completion is undone', () => {
      const hunter = setup();
      hunter.addXp(xpAtLevel(11)); // level 11
      const pointsAt11 = hunter.state.statPoints;

      // Undo back to level 10: exactly 1 point is clawed back
      const result = hunter.removeXp(xpAtLevel(11) - xpAtLevel(10));
      expect(result).toEqual({
        oldLevel: 11,
        newLevel: 10,
        leveledDown: true,
        rankDown: false,
      });
      expect(hunter.state.level).toBe(10);
      expect(hunter.state.statPoints).toBe(pointsAt11 - 1);

      // Undo the level 10 milestone: the 3 points granted on 9 -> 10 are removed
      const milestoneUndo = hunter.removeXp(xpAtLevel(10) - xpAtLevel(9));
      expect(milestoneUndo.newLevel).toBe(9);
      expect(hunter.state.statPoints).toBe(pointsAt11 - 4);
      expect(hunter.state.statPoints).toBe(getStatGainForLevel(9) - getStatGainForLevel(1));
      expect(hunter.state.statPoints).toBe(8);
    });

    it('reports rankDown and recomputes the rank', () => {
      const hunter = setup();
      hunter.addXp(600); // D rank
      const result = hunter.removeXp(200); // back to 400 -> E rank
      expect(result.rankDown).toBe(true);
      expect(hunter.state.rank).toBe('E');
      expect(hunter.state.totalXp).toBe(400);
    });

    it('never drops total XP below zero', () => {
      const hunter = setup();
      hunter.addXp(50);
      const result = hunter.removeXp(10_000);
      expect(hunter.state.totalXp).toBe(0);
      expect(hunter.state.level).toBe(1);
      expect(hunter.state.xp).toBe(0);
      expect(hunter.state.rank).toBe('E');
      expect(result.leveledDown).toBe(false);
    });

    it('never drives stat points negative', () => {
      const hunter = setup();
      hunter.addXp(xpAtLevel(10)); // 12 - 1 = 11 points
      hunter.state.statPoints = 1; // player already spent some
      hunter.removeXp(xpAtLevel(10));
      expect(hunter.state.statPoints).toBe(0);
    });

    it('clears the pending XP animation', () => {
      const hunter = setup();
      hunter.addXp(500, 'INT');
      expect(hunter.pendingXpAnimation).not.toBeNull();
      hunter.removeXp(500);
      expect(hunter.pendingXpAnimation).toBeNull();
    });
  });

  describe('allocateStatPoint', () => {
    it('fails without unallocated points', () => {
      const hunter = setup();
      expect(hunter.allocateStatPoint('STR')).toBe(false);
      expect(hunter.state.stats.STR).toBe(10);
    });

    it('moves a point from the pool into the chosen stat', () => {
      const hunter = setup();
      hunter.addXp(xpAtLevel(2)); // +1 point
      expect(hunter.allocateStatPoint('AGI')).toBe(true);
      expect(hunter.state.stats.AGI).toBe(11);
      expect(hunter.state.statPoints).toBe(0);
      expect(hunter.allocateStatPoint('AGI')).toBe(false);
      expect(hunter.totalStatPoints).toBe(51);
    });
  });

  describe('state helpers', () => {
    it('loads persisted state without sharing references', async () => {
      const hunter = setup();
      expect(hunter.isLoaded).toBe(false);
      const persisted = {
        level: 2,
        xp: 0,
        totalXp: 282,
        rank: 'E' as const,
        stats: { STR: 12, AGI: 10, INT: 10, VIT: 10, SENSE: 10 },
        statPoints: 1,
      };
      await hunter.load(persisted);
      expect(hunter.isLoaded).toBe(true);
      expect(hunter.state).toEqual(persisted);
      expect(hunter.state.stats).not.toBe(persisted.stats);
      persisted.stats.STR = 99;
      expect(hunter.state.stats.STR).toBe(12);
    });

    it('marks loaded even without persisted state', async () => {
      const hunter = setup();
      await hunter.load();
      expect(hunter.isLoaded).toBe(true);
      expect(hunter.state.level).toBe(1);
    });

    it('getPersistedState returns a detached copy', () => {
      const hunter = setup();
      hunter.addXp(xpAtLevel(2));
      const snapshot = hunter.getPersistedState();
      expect(snapshot).toEqual(hunter.state);
      snapshot.stats.STR = 999;
      snapshot.statPoints = 999;
      expect(hunter.state.stats.STR).toBe(10);
      expect(hunter.state.statPoints).toBe(1);
    });

    it('resets to a fresh hunter and clears the animation', () => {
      const hunter = setup();
      hunter.addXp(xpAtLevel(2), 'VIT');
      hunter.allocateStatPoint('VIT');
      hunter.resetHunter();
      expect(hunter.state).toEqual({
        level: 1,
        xp: 0,
        totalXp: 0,
        rank: 'E',
        stats: { STR: 10, AGI: 10, INT: 10, VIT: 10, SENSE: 10 },
        statPoints: 0,
      });
      hunter.clearAnimation();
      expect(hunter.pendingXpAnimation).toBeNull();
    });

    it('formats XP values for display', () => {
      const hunter = setup();
      hunter.addXp(2500);
      expect(hunter.state.level).toBe(8);
      expect(hunter.formattedTotalXp).toBe('2.5K');
      expect(hunter.formattedXp).toBe('238');
      expect(hunter.formattedNextLevelXp).toBe('438');
    });

    it('computes XP progress within the current level', () => {
      const hunter = setup();
      hunter.addXp(xpAtLevel(3)); // start of level 3
      const span = calculateLevelXpRequirement(4) - calculateLevelXpRequirement(3);
      hunter.addXp(Math.floor(span / 2));
      expect(hunter.xpProgress).toBeCloseTo(0.5, 2);
    });
  });
});
