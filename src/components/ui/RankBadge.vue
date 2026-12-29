<script setup lang="ts">
import { computed } from 'vue';
import type { HunterRank } from '../../types';

interface Props {
  rank: HunterRank;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showLabel?: boolean;
  animated?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  size: 'md',
  showLabel: true,
  animated: true,
});

const rankColors: Record<HunterRank, string> = {
  E: '#64748b',
  D: '#22c55e',
  C: '#00d4ff',
  B: '#a855f7',
  A: '#f59e0b',
  S: '#dc143c',
};

const rankLabels: Record<HunterRank, string> = {
  E: 'E-Rank',
  D: 'D-Rank',
  C: 'C-Rank',
  B: 'B-Rank',
  A: 'A-Rank',
  S: 'S-Rank',
};

const rankIcons: Record<HunterRank, string> = {
  E: '◆',
  D: '◆',
  C: '◆',
  B: '◆',
  A: '◆',
  S: '★',
};

const sizeClasses = computed(() => {
  switch (props.size) {
    case 'sm': return 'px-2 py-1 text-xs gap-1';
    case 'md': return 'px-3 py-1.5 text-sm gap-1.5';
    case 'lg': return 'px-4 py-2 text-base gap-2';
    case 'xl': return 'px-6 py-3 text-lg gap-2.5';
  }
});

const iconSizeClasses = computed(() => {
  switch (props.size) {
    case 'sm': return 'w-4 h-4';
    case 'md': return 'w-5 h-5';
    case 'lg': return 'w-6 h-6';
    case 'xl': return 'w-8 h-8';
  }
});

const glowClass = computed(() => {
  if (!props.animated) return '';
  switch (props.rank) {
    case 'D': return 'shadow-glow-green';
    case 'C': return 'shadow-glow-blue';
    case 'B': return 'shadow-glow-purple';
    case 'A': return 'shadow-glow-gold';
    case 'S': return 'shadow-glow-red animate-pulse-glow';
    default: return '';
  }
});
</script>

<template>
  <div
    class="inline-flex items-center justify-center font-cinzel uppercase tracking-wider border-2 rounded-full transition-all duration-300"
    :class="[sizeClasses, glowClass]"
    :style="{
      borderColor: rankColors[rank],
      background: `linear-gradient(135deg, ${rankColors[rank]}20, ${rankColors[rank]}10)`,
      color: rankColors[rank],
      textShadow: animated && rank !== 'E' ? `0 0 10px ${rankColors[rank]}` : 'none',
    }"
  >
    <span :class="iconSizeClasses" aria-hidden="true" :style="{ color: rankColors[rank] }">{{ rankIcons[rank] }}</span>
    <span v-if="showLabel">{{ rankLabels[rank] }}</span>
  </div>
</template>

<style scoped>
.shadow-glow-green { box-shadow: 0 0 15px rgba(34, 197, 94, 0.4), 0 0 30px rgba(34, 197, 94, 0.2); }
.shadow-glow-blue { box-shadow: 0 0 15px rgba(0, 212, 255, 0.4), 0 0 30px rgba(0, 212, 255, 0.2); }
.shadow-glow-purple { box-shadow: 0 0 15px rgba(168, 85, 247, 0.4), 0 0 30px rgba(168, 85, 247, 0.2); }
.shadow-glow-gold { box-shadow: 0 0 15px rgba(255, 215, 0, 0.4), 0 0 30px rgba(255, 215, 0, 0.2); }
.shadow-glow-red { box-shadow: 0 0 15px rgba(220, 20, 60, 0.4), 0 0 30px rgba(220, 20, 60, 0.2); }
</style>