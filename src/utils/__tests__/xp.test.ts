import { describe, expect, it } from 'vitest';
import {
  calculateLevelFromXp,
  calculateLevelXpRequirement,
  calculateRankFromXp,
  calculateStatXpReward,
  formatXp,
  getRankColor,
  getRankGlowClass,
  getRankProgress,
  getStatGainForLevel,
  getXpForCurrentLevel,
  getXpForNextLevel,
} from '../xp';

describe('calculateLevelXpRequirement', () => {
  it('uses the 100 * level^1.5 curve, floored', () => {
    expect(calculateLevelXpRequirement(1)).toBe(100);
    expect(calculateLevelXpRequirement(2)).toBe(282);
    expect(calculateLevelXpRequirement(3)).toBe(519);
    expect(calculateLevelXpRequirement(4)).toBe(800);
    expect(calculateLevelXpRequirement(10)).toBe(3162);
  });

  it('exposes cumulative requirements as current/next level helpers', () => {
    expect(getXpForCurrentLevel(2)).toBe(282);
    expect(getXpForNextLevel(1)).toBe(282);
    expect(getXpForNextLevel(2)).toBe(519);
  });
});

describe('calculateRankFromXp', () => {
  it.each([
    [0, 'E'],
    [499, 'E'],
    [500, 'D'],
    [1999, 'D'],
    [2000, 'C'],
    [4999, 'C'],
    [5000, 'B'],
    [14999, 'B'],
    [15000, 'A'],
    [49999, 'A'],
    [50000, 'S'],
    [1_000_000, 'S'],
  ] as const)('maps %i total XP to rank %s', (xp, rank) => {
    expect(calculateRankFromXp(xp)).toBe(rank);
  });
});

describe('getRankProgress', () => {
  it('reports progress within the current rank band', () => {
    expect(getRankProgress('E', 0)).toEqual({ current: 0, next: 500, progress: 0 });
    expect(getRankProgress('E', 250)).toEqual({ current: 250, next: 500, progress: 0.5 });
    expect(getRankProgress('D', 1250)).toEqual({ current: 750, next: 1500, progress: 0.5 });
    expect(getRankProgress('A', 32500)).toEqual({ current: 17500, next: 35000, progress: 0.5 });
  });

  it('clamps progress to the 0..1 range', () => {
    expect(getRankProgress('S', 50000)).toEqual({ current: 0, next: 0, progress: 1 });
    expect(getRankProgress('S', 75000)).toEqual({ current: 25000, next: 0, progress: 1 });
    expect(getRankProgress('S', 200000)).toEqual({ current: 150000, next: 0, progress: 1 });
    expect(getRankProgress('E', -100).progress).toBe(0);
  });

  it('never returns NaN for any rank', () => {
    const ranks = ['E', 'D', 'C', 'B', 'A', 'S'] as const;
    for (const rank of ranks) {
      for (const xp of [0, 250, 500, 2000, 5000, 15000, 50000, 250000]) {
        const { current, next, progress } = getRankProgress(rank, xp);
        expect(Number.isFinite(current)).toBe(true);
        expect(Number.isFinite(next)).toBe(true);
        expect(Number.isFinite(progress)).toBe(true);
        expect(progress).toBeGreaterThanOrEqual(0);
        expect(progress).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('calculateLevelFromXp', () => {
  it('starts at level 1 with no XP', () => {
    expect(calculateLevelFromXp(0)).toEqual({ level: 1, xpIntoLevel: 0, xpForNextLevel: 282 });
  });

  it('keeps the hunter at level 1 just below the level 2 threshold', () => {
    expect(calculateLevelFromXp(281)).toEqual({ level: 1, xpIntoLevel: 281, xpForNextLevel: 282 });
  });

  it('levels up exactly at the cumulative threshold', () => {
    expect(calculateLevelFromXp(282)).toEqual({ level: 2, xpIntoLevel: 0, xpForNextLevel: 237 });
    expect(calculateLevelFromXp(519)).toEqual({ level: 3, xpIntoLevel: 0, xpForNextLevel: 281 });
  });

  it('reports XP into the current level and the span of that level', () => {
    // 282 (start of level 2) + 100 = 382
    expect(calculateLevelFromXp(382)).toEqual({ level: 2, xpIntoLevel: 100, xpForNextLevel: 237 });
  });

  it('is monotonic across a wide range of XP totals', () => {
    let previousLevel = 1;
    for (let xp = 0; xp <= 200_000; xp += 137) {
      const { level, xpIntoLevel, xpForNextLevel } = calculateLevelFromXp(xp);
      expect(level).toBeGreaterThanOrEqual(previousLevel);
      expect(xpIntoLevel).toBeGreaterThanOrEqual(0);
      expect(xpIntoLevel).toBeLessThan(xpForNextLevel);
      previousLevel = level;
    }
  });
});

describe('calculateStatXpReward', () => {
  it('awards base XP with no streak bonus', () => {
    expect(calculateStatXpReward(25, 0)).toBe(25);
    expect(calculateStatXpReward(100, 0)).toBe(100);
  });

  it('adds 10% per streak day and floors the result', () => {
    expect(calculateStatXpReward(25, 1)).toBe(27); // 27.5 floored
    expect(calculateStatXpReward(25, 3)).toBe(32); // 32.5 floored
    expect(calculateStatXpReward(50, 10)).toBe(100);
  });

  it('applies the optional stat multiplier last', () => {
    expect(calculateStatXpReward(25, 0, 2)).toBe(50);
    expect(calculateStatXpReward(25, 2, 1.5)).toBe(45); // floor(25 * 1.2 * 1.5) = 45
  });
});

describe('getStatGainForLevel', () => {
  it('grants one point per level plus cumulative milestone bonuses', () => {
    expect(getStatGainForLevel(1)).toBe(1);
    expect(getStatGainForLevel(9)).toBe(9);
    expect(getStatGainForLevel(10)).toBe(12); // 10 + 2
    expect(getStatGainForLevel(11)).toBe(13); // 11 + 2 (bonus is kept after the milestone)
    expect(getStatGainForLevel(24)).toBe(28); // 24 + 2*2
    expect(getStatGainForLevel(25)).toBe(32); // 25 + 2*2 + 3
    expect(getStatGainForLevel(49)).toBe(60); // 49 + 2*4 + 3
    expect(getStatGainForLevel(50)).toBe(71); // 50 + 2*5 + 3*2 + 5
    expect(getStatGainForLevel(100)).toBe(142); // 100 + 2*10 + 3*4 + 5*2
  });

  it('increases strictly monotonically with level', () => {
    for (let level = 1; level < 120; level++) {
      expect(getStatGainForLevel(level + 1)).toBeGreaterThan(getStatGainForLevel(level));
    }
  });

  it('grants at least one point for every level-up and milestone bonuses on top', () => {
    expect(getStatGainForLevel(10) - getStatGainForLevel(9)).toBe(3); // 1 + 2
    expect(getStatGainForLevel(11) - getStatGainForLevel(10)).toBe(1);
    expect(getStatGainForLevel(25) - getStatGainForLevel(24)).toBe(4); // 1 + 3
    expect(getStatGainForLevel(50) - getStatGainForLevel(49)).toBe(11); // 1 + 2 + 3 + 5
    expect(getStatGainForLevel(100) - getStatGainForLevel(99)).toBe(11); // 1 + 2 + 3 + 5
  });
});

describe('formatXp', () => {
  it('formats raw, thousands and millions', () => {
    expect(formatXp(0)).toBe('0');
    expect(formatXp(999)).toBe('999');
    expect(formatXp(1000)).toBe('1.0K');
    expect(formatXp(1250)).toBe('1.3K');
    expect(formatXp(999_999)).toBe('1000.0K');
    expect(formatXp(1_000_000)).toBe('1.0M');
    expect(formatXp(2_340_000)).toBe('2.3M');
  });
});

describe('rank cosmetics', () => {
  it('returns a distinct color for every rank', () => {
    const ranks = ['E', 'D', 'C', 'B', 'A', 'S'] as const;
    const colors = ranks.map(getRankColor);
    expect(new Set(colors).size).toBe(ranks.length);
    colors.forEach((color) => expect(color).toMatch(/^#[0-9a-f]{6}$/i));
  });

  it('only gives E no glow class', () => {
    expect(getRankGlowClass('E')).toBe('');
    expect(getRankGlowClass('S')).toBe('shadow-glow-red');
  });
});
