<script setup lang="ts">
import { computed } from 'vue';
import type { GateObjective } from '../../types/gates';

const props = defineProps<{
  objective: GateObjective;
  compact?: boolean;
}>();

const progressPercent = computed(() => {
  if (props.objective.target === 0) return 0;
  return Math.min((props.objective.current / props.objective.target) * 100, 100);
});

const isComplete = computed(() => props.objective.current >= props.objective.target);

const icon = computed((): string => {
  const icons: Record<string, string> = {
    complete_quests: '📋',
    earn_xp: '✨',
    maintain_streak: '🔥',
    complete_difficulty: '⚔️',
    specific_quest: '🎯',
    earn_stat_xp: '📊',
  };
  return icons[props.objective.type] || '📋';
});
</script>

<template>
  <div class="flex items-center gap-3 bg-hunter-bg border border-hunter-border/50 rounded-xl" :class="compact ? 'p-2' : 'p-3'">
    <div class="w-8 h-8 rounded-lg flex items-center justify-center text-lg flex-shrink-0" aria-hidden="true" style="background: linear-gradient(135deg, #a855f730, #a855f710); color: #a855f7;">
      {{ icon }}
    </div>

    <div class="flex-1 min-w-0">
      <div class="flex items-center justify-between gap-2 mb-1">
        <p class="font-cinzel text-hunter-text text-sm truncate">{{ objective.description }}</p>
        <span class="text-xs whitespace-nowrap flex items-center gap-1" :class="isComplete ? 'text-hunter-gold' : 'text-hunter-textMuted'">
          <span class="font-cinzel tabular-nums">{{ objective.current }}</span>
          <span class="font-mono opacity-60">/</span>
          <span class="font-mono tabular-nums">{{ objective.target }}</span>
        </span>
      </div>

      <div
        class="h-1.5 bg-hunter-bg border border-hunter-border rounded-full overflow-hidden"
        role="progressbar"
        :aria-label="objective.description"
        aria-valuemin="0"
        :aria-valuemax="objective.target"
        :aria-valuenow="Math.min(objective.current, objective.target)"
      >
        <div
          class="h-full rounded-full transition-all duration-500 ease-out"
          :style="{
            width: `${progressPercent}%`,
            background: isComplete
              ? 'linear-gradient(90deg, #ffd700, #fff000)'
              : 'linear-gradient(90deg, #a855f7, #a855f7dd)',
          }"
        />
      </div>

      <div v-if="isComplete" class="flex items-center gap-1 text-hunter-gold text-xs font-mono">
        <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
        </svg>
        <span>Complete</span>
      </div>
    </div>
  </div>
</template>
