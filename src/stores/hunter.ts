import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { HunterState, HunterStats, HunterRank } from '../types';
import { calculateLevelFromXp, calculateRankFromXp, getStatGainForLevel, formatXp } from '../utils/xp';

const DEFAULT_STATS: HunterStats = {
  STR: 10,
  AGI: 10,
  INT: 10,
  VIT: 10,
  SENSE: 10,
};

const DEFAULT_STATE: HunterState = {
  level: 1,
  xp: 0,
  totalXp: 0,
  rank: 'E',
  stats: { ...DEFAULT_STATS },
  statPoints: 0,
};

function freshState(): HunterState {
  return { ...DEFAULT_STATE, stats: { ...DEFAULT_STATS } };
}

export const useHunterStore = defineStore('hunter', () => {
  const state = ref<HunterState>(freshState());
  const isLoaded = ref(false);
  const pendingXpAnimation = ref<{ amount: number; stat?: keyof HunterStats } | null>(null);

  async function load(persistedState?: HunterState) {
    if (persistedState) {
      state.value = { ...persistedState, stats: { ...persistedState.stats } };
    }
    isLoaded.value = true;
  }

  function getPersistedState(): HunterState {
    return { ...state.value, stats: { ...state.value.stats } };
  }

  function addXp(amount: number, stat?: keyof HunterStats) {
    const oldLevel = state.value.level;
    const oldRank = state.value.rank;
    
    state.value.xp += amount;
    state.value.totalXp += amount;
    
    // Recalculate level from total XP
    const { level, xpIntoLevel } = calculateLevelFromXp(state.value.totalXp);
    state.value.level = level;
    state.value.xp = xpIntoLevel;
    
    // Update rank
    state.value.rank = calculateRankFromXp(state.value.totalXp);
    
    // Check for level up
    const levelsGained = level - oldLevel;
    if (levelsGained > 0) {
      const statPointsGained = getStatGainForLevel(level) - getStatGainForLevel(oldLevel);
      state.value.statPoints += statPointsGained;
    }
    
    // Trigger animation
    pendingXpAnimation.value = { amount, stat };
    
    return {
      leveledUp: levelsGained > 0,
      levelsGained,
      rankUp: state.value.rank !== oldRank,
      oldRank,
      newRank: state.value.rank,
      statPoints: levelsGained > 0 ? getStatGainForLevel(level) - getStatGainForLevel(oldLevel) : 0,
    };
  }

  /**
   * Reverses previously awarded XP (used when a quest completion is undone).
   * Recalculates level, rank and claws back stat points gained by the lost levels.
   */
  function removeXp(amount: number) {
    const oldLevel = state.value.level;
    const oldRank = state.value.rank;

    state.value.totalXp = Math.max(0, state.value.totalXp - amount);

    const { level, xpIntoLevel } = calculateLevelFromXp(state.value.totalXp);
    state.value.level = level;
    state.value.xp = xpIntoLevel;
    state.value.rank = calculateRankFromXp(state.value.totalXp);

    if (level < oldLevel) {
      const pointsLost = getStatGainForLevel(oldLevel) - getStatGainForLevel(level);
      state.value.statPoints = Math.max(0, state.value.statPoints - pointsLost);
    }

    pendingXpAnimation.value = null;

    return {
      oldLevel,
      newLevel: level,
      leveledDown: level < oldLevel,
      rankDown: state.value.rank !== oldRank,
    };
  }

  function allocateStatPoint(stat: keyof HunterStats): boolean {
    if (state.value.statPoints <= 0) return false;
    
    state.value.stats[stat] += 1;
    state.value.statPoints -= 1;
    return true;
  }

  function resetHunter() {
    state.value = freshState();
  }

  function clearAnimation() {
    pendingXpAnimation.value = null;
  }

  const xpProgress = computed(() => {
    const { xpForNextLevel } = calculateLevelFromXp(state.value.totalXp);
    return xpForNextLevel > 0 ? state.value.xp / xpForNextLevel : 1;
  });

  const xpForNextLevel = computed(() => {
    const { xpForNextLevel } = calculateLevelFromXp(state.value.totalXp);
    return xpForNextLevel;
  });

  const rankProgress = computed(() => {
    const thresholds: Record<HunterRank, number> = {
      E: 0, D: 500, C: 2000, B: 5000, A: 15000, S: 50000,
    };
    const currentThreshold = thresholds[state.value.rank];
    const nextRankIndex = ['E', 'D', 'C', 'B', 'A', 'S'].indexOf(state.value.rank) + 1;
    const nextThreshold = nextRankIndex < 6 ? thresholds[['E', 'D', 'C', 'B', 'A', 'S'][nextRankIndex] as HunterRank] : 50000;
    
    const progress = (state.value.totalXp - currentThreshold) / (nextThreshold - currentThreshold);
    return {
      current: state.value.totalXp - currentThreshold,
      next: nextThreshold - currentThreshold,
      progress: Math.min(Math.max(progress, 0), 1),
    };
  });

  const totalStatPoints = computed(() => {
    return Object.values(state.value.stats).reduce((a, b) => a + b, 0);
  });

  const formattedTotalXp = computed(() => formatXp(state.value.totalXp));
  const formattedXp = computed(() => formatXp(state.value.xp));
  const formattedNextLevelXp = computed(() => formatXp(xpForNextLevel.value));

  return {
    state,
    isLoaded,
    pendingXpAnimation,
    load,
    getPersistedState,
    addXp,
    removeXp,
    allocateStatPoint,
    resetHunter,
    clearAnimation,
    xpProgress,
    xpForNextLevel,
    rankProgress,
    totalStatPoints,
    formattedTotalXp,
    formattedXp,
    formattedNextLevelXp,
  };
});