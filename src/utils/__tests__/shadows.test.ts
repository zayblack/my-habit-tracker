import { describe, expect, it } from 'vitest';
import {
  SHADOW_MAX_LEVEL,
  SHADOW_XP_BONUS_PER_LEVEL,
  applyShadowXpBonus,
  getShadowXpBonusPercent,
  shadowXpBonusPercent,
} from '../shadows';
import type { Shadow } from '../../types';

function makeShadow(overrides: Partial<Shadow> = {}): Shadow {
  return {
    id: 'shadow-1',
    habitId: 'habit-1',
    habitName: 'Morning Run',
    stat: 'STR',
    level: 1,
    totalCompletions: 7,
    extractedAt: 1_700_000_000_000,
    rank: 'E',
    ...overrides,
  };
}

describe('shadow XP bonuses', () => {
  it('grants a fixed bonus percentage per level', () => {
    expect(SHADOW_XP_BONUS_PER_LEVEL).toBe(2);
    expect(shadowXpBonusPercent(0)).toBe(0);
    expect(shadowXpBonusPercent(1)).toBe(2);
    expect(shadowXpBonusPercent(5)).toBe(10);
    expect(shadowXpBonusPercent(SHADOW_MAX_LEVEL)).toBe(20);
  });

  it('clamps levels below zero and above the cap, and floors fractions', () => {
    expect(shadowXpBonusPercent(-3)).toBe(0);
    expect(shadowXpBonusPercent(999)).toBe(20);
    expect(shadowXpBonusPercent(3.9)).toBe(6);
  });

  it('sums bonuses only from shadows matching the requested stat', () => {
    const shadows = [
      makeShadow({ id: 'a', stat: 'STR', level: 2 }), // +4%
      makeShadow({ id: 'b', stat: 'STR', level: 5 }), // +10%
      makeShadow({ id: 'c', stat: 'INT', level: 10 }), // different stat
    ];
    expect(getShadowXpBonusPercent(shadows, 'STR')).toBe(14);
    expect(getShadowXpBonusPercent(shadows, 'INT')).toBe(20);
    expect(getShadowXpBonusPercent(shadows, 'VIT')).toBe(0);
    expect(getShadowXpBonusPercent([], 'STR')).toBe(0);
  });

  it('applies the bonus to XP rewards and floors the result', () => {
    expect(applyShadowXpBonus(25, 20)).toBe(30);
    expect(applyShadowXpBonus(27, 14)).toBe(30); // 30.78 -> 30
    expect(applyShadowXpBonus(25, 0)).toBe(25);
    expect(applyShadowXpBonus(0, 50)).toBe(0);
    expect(applyShadowXpBonus(25, -5)).toBe(25);
  });
});
