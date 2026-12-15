import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { Shadow, Habit, HunterRank } from '../types';
import { RANK_ORDER } from '../types';
import { generateId } from '../utils/dates';

export const useShadowsStore = defineStore('shadows', () => {
  const shadows = ref<Shadow[]>([]);
  const isLoaded = ref(false);

  async function load(persistedShadows?: Shadow[]) {
    if (persistedShadows) shadows.value = persistedShadows;
    isLoaded.value = true;
  }

  function getPersistedShadows(): Shadow[] {
    return [...shadows.value];
  }

  function calculateShadowRank(totalCompletions: number): HunterRank {
    if (totalCompletions >= 500) return 'S';
    if (totalCompletions >= 200) return 'A';
    if (totalCompletions >= 100) return 'B';
    if (totalCompletions >= 50) return 'C';
    if (totalCompletions >= 20) return 'D';
    return 'E';
  }

  function extractShadow(habit: Habit): Shadow | null {
    if (habit.currentStreak < 7) return null;
    
    const existing = shadows.value.find(s => s.habitId === habit.id);
    if (existing) return null;
    
    const shadow: Shadow = {
      id: generateId(),
      habitId: habit.id,
      habitName: habit.name,
      stat: habit.stat,
      level: Math.floor(habit.currentStreak / 7),
      totalCompletions: habit.completions.length,
      extractedAt: Date.now(),
      rank: calculateShadowRank(habit.completions.length),
    };
    
    shadows.value.unshift(shadow);
    return shadow;
  }

  function upgradeShadow(shadowId: string) {
    const shadow = shadows.value.find(s => s.id === shadowId);
    if (shadow) {
      shadow.level += 1;
      shadow.rank = calculateShadowRank(shadow.totalCompletions);
    }
  }

  function dismissShadow(shadowId: string) {
    const index = shadows.value.findIndex(s => s.id === shadowId);
    if (index !== -1) {
      shadows.value.splice(index, 1);
    }
  }

  const shadowsByRank = computed(() => {
    const grouped: Record<HunterRank, Shadow[]> = {
      E: [], D: [], C: [], B: [], A: [], S: [],
    };
    for (const shadow of shadows.value) {
      grouped[shadow.rank].push(shadow);
    }
    return grouped;
  });

  const totalShadows = computed(() => shadows.value.length);
  const highestRankShadow = computed(() => {
    if (shadows.value.length === 0) return null;
    return [...shadows.value].sort((a, b) => 
      RANK_ORDER.indexOf(b.rank) - RANK_ORDER.indexOf(a.rank)
    )[0];
  });

  const shadowsByStat = computed(() => {
    const grouped: Record<string, Shadow[]> = {
      STR: [], AGI: [], INT: [], VIT: [], SENSE: [],
    };
    for (const shadow of shadows.value) {
      grouped[shadow.stat].push(shadow);
    }
    return grouped;
  });

  return {
    shadows,
    isLoaded,
    load,
    getPersistedShadows,
    extractShadow,
    upgradeShadow,
    dismissShadow,
    shadowsByRank,
    totalShadows,
    highestRankShadow,
    shadowsByStat,
  };
});