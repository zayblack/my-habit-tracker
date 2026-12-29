import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { HunterRank } from '../types';

export interface LevelUpAnimation {
  show: boolean;
  level: number;
  rank?: HunterRank;
  statPoints?: number;
  type: 'level' | 'rank';
}

export const useAnimationStore = defineStore('animations', () => {
  const levelUpAnim = ref<LevelUpAnimation>({
    show: false,
    level: 1,
    type: 'level',
  });

  /**
   * Shows the level-up / rank-up dialog. It stays open until the user dismisses it
   * (no auto-close timer) so it can be read and operated with a keyboard/screen reader.
   */
  function triggerLevelUp(level: number, statPoints = 0, newRank?: HunterRank) {
    levelUpAnim.value = {
      show: true,
      level,
      rank: newRank,
      statPoints,
      type: newRank ? 'rank' : 'level',
    };
  }

  function dismissLevelUp() {
    levelUpAnim.value = { ...levelUpAnim.value, show: false };
  }

  return {
    levelUpAnim,
    triggerLevelUp,
    dismissLevelUp,
  };
});
