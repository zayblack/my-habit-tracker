import type { HunterRank } from '../types';

export function calculateLevelXpRequirement(level: number): number {
  return Math.floor(100 * Math.pow(level, 1.5));
}

export function calculateRankFromXp(totalXp: number): HunterRank {
  const thresholds = [
    { rank: 'S' as HunterRank, xp: 50000 },
    { rank: 'A' as HunterRank, xp: 15000 },
    { rank: 'B' as HunterRank, xp: 5000 },
    { rank: 'C' as HunterRank, xp: 2000 },
    { rank: 'D' as HunterRank, xp: 500 },
    { rank: 'E' as HunterRank, xp: 0 },
  ];
  
  for (const { rank, xp } of thresholds) {
    if (totalXp >= xp) return rank;
  }
  return 'E';
}

export function getXpForNextLevel(level: number): number {
  return calculateLevelXpRequirement(level + 1);
}

export function getXpForCurrentLevel(level: number): number {
  return calculateLevelXpRequirement(level);
}

export function getRankProgress(rank: HunterRank, totalXp: number): { current: number; next: number; progress: number } {
  const thresholds: Record<HunterRank, number> = {
    E: 0,
    D: 500,
    C: 2000,
    B: 5000,
    A: 15000,
    S: 50000,
  };
  
  const currentThreshold = thresholds[rank];
  const nextRankIndex = ['E', 'D', 'C', 'B', 'A', 'S'].indexOf(rank) + 1;

  // S-Rank is the highest rank: there is no next threshold to progress towards.
  if (nextRankIndex >= 6) {
    return {
      current: Math.max(0, totalXp - currentThreshold),
      next: 0,
      progress: 1,
    };
  }

  const nextThreshold = thresholds[['E', 'D', 'C', 'B', 'A', 'S'][nextRankIndex] as HunterRank];
  const progress = (totalXp - currentThreshold) / (nextThreshold - currentThreshold);

  return {
    current: totalXp - currentThreshold,
    next: nextThreshold - currentThreshold,
    progress: Math.min(Math.max(progress, 0), 1),
  };
}

export function calculateLevelFromXp(totalXp: number): { level: number; xpIntoLevel: number; xpForNextLevel: number } {
  let level = 1;
  let xpForCurrentLevel = 0;
  
  while (true) {
    const xpForNext = calculateLevelXpRequirement(level + 1);
    if (totalXp < xpForNext) {
      return {
        level,
        xpIntoLevel: totalXp - xpForCurrentLevel,
        xpForNextLevel: xpForNext - xpForCurrentLevel,
      };
    }
    xpForCurrentLevel = xpForNext;
    level++;
    if (level > 1000) break; // Safety cap
  }
  
  return { level: 1000, xpIntoLevel: 0, xpForNextLevel: 0 };
}

export function calculateStatXpReward(baseXp: number, streak: number, statMultiplier: number = 1): number {
  // XP = Base * (1 + streak * 0.1) * statMultiplier
  return Math.floor(baseXp * (1 + streak * 0.1) * statMultiplier);
}

export function getStatGainForLevel(level: number): number {
  // Cumulative stat points earned by reaching `level`: 1 per level plus milestone
  // bonuses that stay earned. Counting bonus levels (`floor(level / N)`) instead of
  // only the exact milestone level keeps the total monotonic, so each level-up always
  // grants at least 1 point and leveling down always claws points back.
  return (
    level +
    2 * Math.floor(level / 10) + // +2 at 10, 20, 30...
    3 * Math.floor(level / 25) + // +3 at 25, 50, 75...
    5 * Math.floor(level / 50)   // +5 at 50, 100...
  );
}

export function formatXp(xp: number): string {
  if (xp >= 1000000) return `${(xp / 1000000).toFixed(1)}M`;
  if (xp >= 1000) return `${(xp / 1000).toFixed(1)}K`;
  return xp.toString();
}

export function getRankColor(rank: HunterRank): string {
  const colors: Record<HunterRank, string> = {
    E: '#64748b',
    D: '#22c55e',
    C: '#00d4ff',
    B: '#a855f7',
    A: '#f59e0b',
    S: '#dc143c',
  };
  return colors[rank];
}

export function getRankGlowClass(rank: HunterRank): string {
  const classes: Record<HunterRank, string> = {
    E: '',
    D: 'shadow-glow-green',
    C: 'shadow-glow-blue',
    B: 'shadow-glow-purple',
    A: 'shadow-glow-gold',
    S: 'shadow-glow-red',
  };
  return classes[rank];
}