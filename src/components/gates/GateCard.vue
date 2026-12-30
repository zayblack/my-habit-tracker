<script setup lang="ts">
import { computed } from 'vue';
import { getDifficultyColor } from '../../types/gates';
import type { Gate } from '../../types';
import ObjectiveRow from './ObjectiveRow.vue';

const props = defineProps<{
  gate: Gate;
  progressPercent: number;
  timeRemaining: number;
  canEnter: boolean;
}>();

const emit = defineEmits<{
  click: [gate: Gate];
  enter: [gate: Gate];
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

function formatTime(ms: number): string {
  if (ms <= 0) return 'Expired';
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function getRewardIcon(type: string): string {
  const icons: Record<string, string> = {
    xp: '✨',
    stat_points: '📊',
    gate_key: '🔑',
    shadow_fragment: '👻',
    cosmetic: '🎖️',
    streak_freeze: '❄️',
    xp_potion: '🧪',
  };
  return icons[type] || '🎁';
}

function handleClick() {
  emit('click', props.gate);
}

function handleEnter() {
  emit('enter', props.gate);
}
</script>

<template>
  <article class="group relative">
    <div
      class="relative bg-hunter-card border border-hunter-border/50 rounded-2xl p-5 transition-all duration-300 hover:border-hunter-primary/50 hover:shadow-glow-gold"
      :style="{ borderLeftColor: difficultyColor, borderLeftWidth: '4px' }"
    >
      <!-- Gate Type & Difficulty Badges -->
      <div class="flex items-center justify-between mb-4">
        <div class="flex items-center gap-2">
          <span class="text-2xl" aria-hidden="true">{{ typeIcon }}</span>
          <span class="px-2 py-1 text-xs font-mono rounded-full"
            :style="{ background: `${difficultyColor}30`, color: difficultyColor, borderColor: difficultyColor }"
            :class="['border', 'border-hunter-border/50']"
          >
            {{ gate.difficulty }}
          </span>
        </div>
        <div class="flex items-center gap-2 text-hunter-textMuted text-xs font-mono">
          <span>{{ formatTime(timeRemaining) }}</span>
        </div>
      </div>

      <!-- Gate Name & Description -->
      <h3 class="font-cinzel text-hunter-text text-lg mb-2 group-hover:text-hunter-gold transition-colors">
        <button
          type="button"
          class="text-left min-h-[44px] rounded-lg hover:text-hunter-gold transition-colors"
          @click="handleClick"
        >
          {{ gate.name }}
        </button>
      </h3>
      <p class="text-hunter-textMuted text-sm mb-4 line-clamp-2">{{ gate.description }}</p>

      <!-- Progress Bar -->
      <div class="mb-4">
        <div class="flex items-center justify-between text-xs font-mono text-hunter-textMuted mb-1.5">
          <span>Progress</span>
          <span class="text-hunter-gold">{{ Math.round(progressPercent) }}%</span>
        </div>
        <div
          class="h-2 bg-hunter-bg border border-hunter-border rounded-full overflow-hidden"
          role="progressbar"
          :aria-label="`${gate.name} objectives progress`"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="Math.round(progressPercent)"
        >
          <div
            class="h-full rounded-full transition-all duration-1000 ease-out"
            :style="{
              width: `${progressPercent}%`,
              background: `linear-gradient(90deg, ${difficultyColor}, ${difficultyColor}dd)`,
              boxShadow: `0 0 10px ${difficultyColor}, 0 0 20px ${difficultyColor}80`,
            }"
          />
        </div>
      </div>

      <!-- Objectives Preview -->
      <div class="mb-4 space-y-2 max-h-24 overflow-y-auto">
        <ObjectiveRow
          v-for="objective in gate.objectives"
          :key="objective.id"
          :objective="objective"
          :compact="true"
        />
      </div>

      <!-- Rewards Preview -->
      <div class="flex flex-wrap gap-2 mb-4">
        <span v-for="(reward, index) in gate.rewards" :key="`${reward.type}-${index}`" class="px-2 py-1 text-xs font-mono rounded-full bg-hunter-bg border border-hunter-border/50 text-hunter-textMuted flex items-center gap-1">
          <span aria-hidden="true">{{ getRewardIcon(reward.type) }}</span>
          <span class="text-[10px]">{{ reward.amount }}{{ reward.type === 'xp' ? ' XP' : reward.type === 'stat_points' ? ' SP' : '' }}</span>
        </span>
      </div>

      <!-- Action Buttons -->
      <div class="flex gap-2 pt-3 border-t border-hunter-border/30">
        <button
          type="button"
          class="flex-1 px-4 py-2.5 min-h-[44px] text-sm font-mono rounded-xl transition-all duration-200"
          :class="canEnter
            ? 'bg-hunter-gold text-hunter-bg hover:bg-hunter-goldGlow shadow-glow-gold'
            : 'bg-hunter-bg border border-hunter-border/50 text-hunter-textMuted cursor-not-allowed'"
          :disabled="!canEnter"
          :aria-label="`Enter ${gate.name}`"
          @click="handleEnter"
        >
          <svg class="w-4 h-4 inline mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 3.055A9.001 9.001 0 1020.945 12H12a9.001 9.001 0 00-9-8.945M12 12a9 9 0 000 18 9 9 0 000-18z" />
          </svg>
          Enter Gate
        </button>
        <button
          type="button"
          class="inline-flex items-center justify-center px-4 py-2.5 min-h-[44px] min-w-[44px] text-sm font-mono rounded-xl bg-hunter-bg border border-hunter-border/50 text-hunter-textMuted hover:text-hunter-text hover:border-hunter-primary/50 transition-all duration-200"
          :aria-label="`View details for ${gate.name}`"
          @click="handleClick"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.068 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
        </button>
      </div>
    </div>
  </article>
</template>
