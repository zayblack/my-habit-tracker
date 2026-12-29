<script setup lang="ts">
import { computed } from 'vue';
import { getDifficultyColor } from '../../types/gates';
import type { Gate } from '../../types';

const props = defineProps<{
  gate: Gate;
  claimed: boolean;
}>();

const emit = defineEmits<{
  claim: [gate: Gate];
}>();

const difficultyColor = computed(() => getDifficultyColor(props.gate.difficulty));
const typeIcon = computed(() => {
  const icons: Record<string, string> = {
    daily: '📅',
    weekly: '📆',
    special: '✨',
    boss: '👑',
  };
  return icons[props.gate.type] || '🚪';
});

const totalXp = computed(() => {
  return props.gate.rewards
    .filter(r => r.type === 'xp')
    .reduce((sum, r) => sum + r.amount, 0);
});

const totalStatPoints = computed(() => {
  return props.gate.rewards
    .filter(r => r.type === 'stat_points')
    .reduce((sum, r) => sum + r.amount, 0);
});
</script>

<template>
  <article class="group relative">
    <div
      class="relative bg-hunter-card border border-hunter-border/50 rounded-2xl p-4 transition-all duration-300 hover:border-hunter-gold/50 hover:shadow-glow-gold"
      :style="{ borderLeftColor: difficultyColor, borderLeftWidth: '4px' }"
    >
      <!-- Gate Type & Difficulty -->
      <div class="flex items-center justify-between mb-3">
        <div class="flex items-center gap-2">
          <span class="text-xl" aria-hidden="true">{{ typeIcon }}</span>
          <span
            class="px-2 py-1 text-xs font-mono rounded-full border"
            :style="{ background: `${difficultyColor}30`, color: difficultyColor, borderColor: difficultyColor }"
          >
            {{ gate.difficulty }}
          </span>
        </div>
        <div v-if="gate.type === 'boss'" class="flex items-center gap-1">
          <span class="text-hunter-gold animate-pulse">★ BOSS</span>
        </div>
      </div>

      <!-- Gate Name -->
      <h3 class="font-cinzel text-hunter-text text-lg mb-2">{{ gate.name }}</h3>

      <!-- Rewards Summary -->
      <div class="flex items-center gap-4 flex-wrap mb-3 pt-3 border-t border-hunter-border/30">
        <div class="flex items-center gap-1.5 text-hunter-gold">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
          </svg>
          <span class="font-mono font-bold">{{ totalXp.toLocaleString() }} XP</span>
        </div>
        <div class="flex items-center gap-1.5 text-hunter-primary">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.864 19 7.5 19s3.332.477 4.5 1.253v-13Z" />
          </svg>
          <span class="font-mono font-bold">+{{ totalStatPoints }} SP</span>
        </div>
        <div v-if="gate.rewards.some(r => r.type === 'shadow_fragment')" class="flex items-center gap-1.5 text-hunter-red">
          <span class="text-lg" aria-hidden="true">👻</span>
          <span class="font-mono font-bold">
            +{{ gate.rewards.find(r => r.type === 'shadow_fragment')?.amount || 0 }} Fragments
          </span>
        </div>
      </div>

      <!-- Completion Date -->
      <div class="text-hunter-textMuted text-xs font-mono mb-3">
        Cleared {{ new Date(gate.completedAt!).toLocaleDateString() }}
      </div>

      <!-- Claim Button -->
      <button
        v-if="!claimed"
        type="button"
        @click="emit('claim', gate)"
        class="w-full px-4 py-2.5 min-h-[44px] text-sm font-mono rounded-xl bg-hunter-gold text-hunter-bg hover:bg-hunter-goldGlow shadow-glow-gold transition-all duration-200"
        :aria-label="`Claim rewards for ${gate.name}`"
      >
        <svg class="w-4 h-4 inline mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
        </svg>
        Claim Rewards
      </button>

      <div v-else class="flex items-center justify-center gap-2 text-hunter-textMuted text-sm">
        <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
        </svg>
        <span class="font-mono">Rewards Claimed</span>
      </div>
    </div>
  </article>
</template>
