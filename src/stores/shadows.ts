import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { Shadow, Habit, HunterRank, StatType } from '../types';
import { RANK_ORDER } from '../types';
import { generateId } from '../utils/dates';
import {
  SHADOW_MAX_LEVEL,
  getShadowXpBonusPercent,
  shadowXpBonusPercent,
} from '../utils/shadows';
import { useHunterStore } from './hunter';

export { SHADOW_MAX_LEVEL, SHADOW_XP_BONUS_PER_LEVEL } from '../utils/shadows';
/** Stat points required to manually strengthen a shadow by one level. */
export const SHADOW_STRENGTHEN_COST = 1;

export const useShadowsStore = defineStore('shadows', () => {
  const hunterStore = useHunterStore();

  const shadows = ref<Shadow[]>([]);
  /** Quest ids whose released shadow must never be offered for extraction again. */
  const dismissedHabitIds = ref<string[]>([]);
  const isLoaded = ref(false);

  async function load(persistedShadows?: Shadow[], persistedDismissedHabitIds?: string[]) {
    if (persistedShadows) shadows.value = persistedShadows;
    if (persistedDismissedHabitIds) {
      dismissedHabitIds.value = [...new Set(persistedDismissedHabitIds)];
    }
    isLoaded.value = true;
  }

  function getPersistedShadows(): Shadow[] {
    return [...shadows.value];
  }

  function getPersistedDismissedHabitIds(): string[] {
    return [...dismissedHabitIds.value];
  }

  function calculateShadowRank(totalCompletions: number): HunterRank {
    if (totalCompletions >= 500) return 'S';
    if (totalCompletions >= 200) return 'A';
    if (totalCompletions >= 100) return 'B';
    if (totalCompletions >= 50) return 'C';
    if (totalCompletions >= 20) return 'D';
    return 'E';
  }

  function hasShadow(habitId: string): boolean {
    return shadows.value.some(s => s.habitId === habitId);
  }

  function isDismissed(habitId: string): boolean {
    return dismissedHabitIds.value.includes(habitId);
  }

  /** A quest is extractable at a 7+ day streak unless it already has a shadow or was released. */
  function canExtract(habit: Habit): boolean {
    return habit.currentStreak >= 7 && !hasShadow(habit.id) && !isDismissed(habit.id);
  }

  function levelForStreak(streak: number): number {
    return Math.max(1, Math.min(SHADOW_MAX_LEVEL, Math.floor(streak / 7)));
  }

  function extractShadow(habit: Habit): Shadow | null {
    if (!canExtract(habit)) return null;

    const shadow: Shadow = {
      id: generateId(),
      habitId: habit.id,
      habitName: habit.name,
      stat: habit.stat,
      level: levelForStreak(habit.currentStreak),
      totalCompletions: habit.completions.length,
      extractedAt: Date.now(),
      rank: calculateShadowRank(habit.completions.length),
    };

    shadows.value.unshift(shadow);
    return shadow;
  }

  /**
   * Keeps an existing shadow in sync with its quest: levels it up as streak milestones are
   * reached (never lowers it, so an accidental undo doesn't erase progress) and refreshes
   * completions/rank/name.
   */
  function syncShadowForHabit(habit: Habit): Shadow | null {
    const shadow = shadows.value.find(s => s.habitId === habit.id);
    if (!shadow) return null;

    const milestone = levelForStreak(habit.currentStreak);
    if (milestone > shadow.level) {
      shadow.level = milestone;
    }
    shadow.totalCompletions = Math.max(shadow.totalCompletions, habit.completions.length);
    shadow.habitName = habit.name;
    shadow.rank = calculateShadowRank(shadow.totalCompletions);
    return shadow;
  }

  /** Strengthens a shadow by one level for stat points. Returns true when it was upgraded. */
  function upgradeShadow(shadowId: string): boolean {
    const shadow = shadows.value.find(s => s.id === shadowId);
    if (!shadow) return false;
    if (shadow.level >= SHADOW_MAX_LEVEL) return false;
    if (hunterStore.state.statPoints < SHADOW_STRENGTHEN_COST) return false;

    hunterStore.state.statPoints -= SHADOW_STRENGTHEN_COST;
    shadow.level += 1;
    shadow.rank = calculateShadowRank(shadow.totalCompletions);
    return true;
  }

  /**
   * Removes a shadow from the army without opting the quest out of future extraction
   * (used when undoing the completion that earned it).
   */
  function removeShadow(shadowId: string) {
    const index = shadows.value.findIndex(s => s.id === shadowId);
    if (index === -1) return;
    shadows.value.splice(index, 1);
  }

  /**
   * Releases a shadow from the army. The quest is opted out of future extraction so the
   * released shadow doesn't immediately reappear on the next visit.
   */
  function dismissShadow(shadowId: string) {
    const index = shadows.value.findIndex(s => s.id === shadowId);
    if (index === -1) return;
    const [removed] = shadows.value.splice(index, 1);
    if (removed.habitId && !dismissedHabitIds.value.includes(removed.habitId)) {
      dismissedHabitIds.value.push(removed.habitId);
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

  /** Total bonus XP percentage each stat receives from its shadows. */
  const statXpBonuses = computed<Record<StatType, number>>(() => ({
    STR: getShadowXpBonusPercent(shadows.value, 'STR'),
    AGI: getShadowXpBonusPercent(shadows.value, 'AGI'),
    INT: getShadowXpBonusPercent(shadows.value, 'INT'),
    VIT: getShadowXpBonusPercent(shadows.value, 'VIT'),
    SENSE: getShadowXpBonusPercent(shadows.value, 'SENSE'),
  }));

  function getXpBonusForStat(stat: StatType): number {
    return getShadowXpBonusPercent(shadows.value, stat);
  }

  function getShadowBonusPercent(shadow: Shadow): number {
    return shadowXpBonusPercent(shadow.level);
  }

  return {
    shadows,
    dismissedHabitIds,
    isLoaded,
    load,
    getPersistedShadows,
    getPersistedDismissedHabitIds,
    calculateShadowRank,
    hasShadow,
    isDismissed,
    canExtract,
    extractShadow,
    syncShadowForHabit,
    upgradeShadow,
    removeShadow,
    dismissShadow,
    shadowsByRank,
    totalShadows,
    highestRankShadow,
    shadowsByStat,
    statXpBonuses,
    getXpBonusForStat,
    getShadowBonusPercent,
  };
});
