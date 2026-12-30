import type { Shadow, StatType } from '../types';

/** Shadows level up automatically with 7-day streak milestones, up to this cap. */
export const SHADOW_MAX_LEVEL = 10;
/** Bonus XP percentage granted to matching-stat quests per shadow level. */
export const SHADOW_XP_BONUS_PER_LEVEL = 2;

/** XP bonus percentage a single shadow grants at the given level. */
export function shadowXpBonusPercent(level: number): number {
  const clamped = Math.max(0, Math.min(SHADOW_MAX_LEVEL, Math.floor(level)));
  return clamped * SHADOW_XP_BONUS_PER_LEVEL;
}

/** Total XP bonus percentage from all shadows matching a stat. */
export function getShadowXpBonusPercent(shadows: Shadow[], stat: StatType): number {
  return shadows
    .filter(shadow => shadow.stat === stat)
    .reduce((sum, shadow) => sum + shadowXpBonusPercent(shadow.level), 0);
}

/** Applies a percentage bonus to an XP reward (floored, consistent with streak rewards). */
export function applyShadowXpBonus(xp: number, bonusPercent: number): number {
  if (xp <= 0 || bonusPercent <= 0) return xp;
  return Math.floor(xp * (1 + bonusPercent / 100));
}
