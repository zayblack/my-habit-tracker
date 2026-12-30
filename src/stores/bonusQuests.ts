import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { BonusQuestState, StatType } from '../types';
import { STAT_ORDER } from '../types';
import { getEligibleBonusQuests } from '../utils/bonusQuests';
import type { BonusOffer } from '../utils/bonusQuests';
import { currentTime } from '../composables/useClock';
import { useHabitsStore } from './habits';
import { useHunterStore } from './hunter';

function normalizeFocusStats(stats?: readonly StatType[] | null): StatType[] {
  const selected = new Set(stats ?? []);
  return STAT_ORDER.filter((stat) => selected.has(stat));
}

function normalizeIds(ids?: readonly string[] | null): string[] {
  return [...new Set((ids ?? []).filter((id) => typeof id === 'string' && id.length > 0))];
}

export const useBonusQuestsStore = defineStore('bonusQuests', () => {
  const hunterStore = useHunterStore();
  const habitsStore = useHabitsStore();

  const focusStats = ref<StatType[]>([]);
  const acceptedTemplateIds = ref<string[]>([]);
  const dismissedTemplateIds = ref<string[]>([]);
  const notifiedTemplateIds = ref<string[]>([]);
  const isLoaded = ref(false);

  async function load(persistedState?: BonusQuestState | null) {
    focusStats.value = normalizeFocusStats(persistedState?.focusStats);
    acceptedTemplateIds.value = normalizeIds(persistedState?.acceptedTemplateIds);
    dismissedTemplateIds.value = normalizeIds(persistedState?.dismissedTemplateIds);
    notifiedTemplateIds.value = normalizeIds(persistedState?.notifiedTemplateIds);
    isLoaded.value = true;
  }

  function getPersistedState(): BonusQuestState {
    return {
      focusStats: [...focusStats.value],
      acceptedTemplateIds: [...acceptedTemplateIds.value],
      dismissedTemplateIds: [...dismissedTemplateIds.value],
      notifiedTemplateIds: [...notifiedTemplateIds.value],
    };
  }

  function resetBonusQuests() {
    focusStats.value = [];
    acceptedTemplateIds.value = [];
    dismissedTemplateIds.value = [];
    notifiedTemplateIds.value = [];
  }

  function isFocused(stat: StatType): boolean {
    return focusStats.value.includes(stat);
  }

  function toggleFocus(stat: StatType) {
    const next = new Set(focusStats.value);
    if (next.has(stat)) next.delete(stat);
    else next.add(stat);
    focusStats.value = STAT_ORDER.filter((candidate) => next.has(candidate));
  }

  const resolvedTemplateIds = computed(
    () => new Set([...acceptedTemplateIds.value, ...dismissedTemplateIds.value]),
  );

  /** Currently available offers, recomputed reactively from focus, progress, and resolutions. */
  const eligibleOffers = computed<BonusOffer[]>(() => {
    const now = currentTime();
    return getEligibleBonusQuests({
      hunter: hunterStore.state,
      habits: habitsStore.habits,
      completions: habitsStore.completions,
      now,
      focusStats: focusStats.value,
      acceptedTemplateIds: acceptedTemplateIds.value,
      dismissedTemplateIds: dismissedTemplateIds.value,
    });
  });

  function acceptOffer(templateId: string): boolean {
    if (resolvedTemplateIds.value.has(templateId)) return false;
    acceptedTemplateIds.value = [...acceptedTemplateIds.value, templateId];
    return true;
  }

  function dismissOffer(templateId: string): boolean {
    if (resolvedTemplateIds.value.has(templateId)) return false;
    dismissedTemplateIds.value = [...dismissedTemplateIds.value, templateId];
    return true;
  }

  /** Marks unseen eligible offers as notified and returns them (used for one-time toasts). */
  function claimNewOffers(): BonusOffer[] {
    const notified = new Set(notifiedTemplateIds.value);
    const fresh = eligibleOffers.value.filter((offer) => !notified.has(offer.template.id));
    if (fresh.length > 0) {
      notifiedTemplateIds.value = [
        ...notifiedTemplateIds.value,
        ...fresh.map((offer) => offer.template.id),
      ];
    }
    return fresh;
  }

  return {
    focusStats,
    acceptedTemplateIds,
    dismissedTemplateIds,
    notifiedTemplateIds,
    isLoaded,
    eligibleOffers,
    load,
    getPersistedState,
    resetBonusQuests,
    isFocused,
    toggleFocus,
    acceptOffer,
    dismissOffer,
    claimNewOffers,
  };
});
