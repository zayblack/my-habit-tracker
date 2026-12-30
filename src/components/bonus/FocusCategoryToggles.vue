<script setup lang="ts">
import { useBonusQuestsStore } from '../../stores/bonusQuests';
import { STAT_ICONS, STAT_LABELS, STAT_ORDER } from '../../types';

const bonusQuestsStore = useBonusQuestsStore();
</script>

<template>
  <div
    class="grid grid-cols-2 sm:grid-cols-5 gap-2"
    role="group"
    aria-label="Focus categories"
    data-testid="focus-categories"
  >
    <button
      v-for="stat in STAT_ORDER"
      :key="stat"
      type="button"
      :aria-pressed="bonusQuestsStore.isFocused(stat)"
      :aria-label="STAT_LABELS[stat]"
      class="min-h-[52px] px-3 py-2.5 rounded-xl border-2 transition-all duration-200 flex items-center justify-center gap-2 text-xs font-mono"
      :class="bonusQuestsStore.isFocused(stat)
        ? 'border-hunter-primary bg-hunter-primary/10 text-hunter-primary shadow-glow-blue'
        : 'border-hunter-border text-hunter-textMuted hover:border-hunter-primary/50 hover:text-hunter-text'"
      @click="bonusQuestsStore.toggleFocus(stat)"
    >
      <span class="text-lg" aria-hidden="true">{{ STAT_ICONS[stat] }}</span>
      <span class="truncate">{{ STAT_LABELS[stat] }}</span>
    </button>
  </div>
</template>
