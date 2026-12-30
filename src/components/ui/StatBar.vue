<script setup lang="ts">
import { computed } from 'vue';
import type { StatType } from '../../types';
import { STAT_COLORS, STAT_LABELS, STAT_ICONS } from '../../types';

interface Props {
  stat: StatType;
  value: number;
  max?: number;
  showLabel?: boolean;
  showValue?: boolean;
  animated?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const props = withDefaults(defineProps<Props>(), {
  max: 100,
  showLabel: true,
  showValue: true,
  animated: true,
  size: 'md',
});

const progress = computed(() => Math.min(props.value / props.max, 1));

const sizeClasses = computed(() => {
  switch (props.size) {
    case 'sm': return 'h-1.5';
    case 'md': return 'h-2.5';
    case 'lg': return 'h-4';
  }
});

const labelSizeClasses = computed(() => {
  switch (props.size) {
    case 'sm': return 'text-xs';
    case 'md': return 'text-sm';
    case 'lg': return 'text-base';
  }
});

const barColor = computed(() => STAT_COLORS[props.stat]);
const statLabel = computed(() => STAT_LABELS[props.stat]);
const statIcon = computed(() => STAT_ICONS[props.stat]);
</script>

<template>
  <div class="w-full">
    <div v-if="showLabel" class="flex items-center gap-2 mb-1.5">
      <span class="text-lg" aria-hidden="true">{{ statIcon }}</span>
      <span class="font-cinzel text-hunter-gold uppercase tracking-wider" :class="labelSizeClasses">{{ statLabel }}</span>
    </div>
    
    <div 
      class="relative bg-hunter-bg border border-hunter-border rounded-full overflow-hidden"
      :class="sizeClasses"
      role="progressbar"
      :aria-label="`${statLabel} progress`"
      aria-valuemin="0"
      :aria-valuemax="max"
      :aria-valuenow="Math.min(Math.max(value, 0), max)"
    >
      <div
        v-if="animated"
        class="absolute top-0 left-0 h-full rounded-full transition-all duration-1000 ease-out"
        :class="sizeClasses"
        :style="{
          width: `${progress * 100}%`,
          background: `linear-gradient(90deg, ${barColor}, ${barColor}dd)`,
          boxShadow: `0 0 10px ${barColor}, 0 0 20px ${barColor}80`,
        }"
      />
      <div
        v-else
        class="absolute top-0 left-0 h-full rounded-full"
        :class="sizeClasses"
        :style="{
          width: `${progress * 100}%`,
          background: `linear-gradient(90deg, ${barColor}, ${barColor}dd)`,
        }"
      />
      
      <!-- Background segments -->
      <div class="absolute inset-0 flex" aria-hidden="true">
        <div v-for="i in 10" :key="i" class="flex-1 border-r border-hunter-border/30 last:border-0" />
      </div>
    </div>

    <!-- Value at bottom -->
    <div v-if="showValue" class="flex justify-end mt-1.5" :class="labelSizeClasses">
      <span class="flex items-center gap-1">
        <span class="font-cinzel text-hunter-text tabular-nums">{{ value }}</span>
        <span class="text-hunter-textMuted/60 font-mono">/</span>
        <span class="font-mono text-hunter-textMuted tabular-nums">{{ max }}</span>
      </span>
    </div>
  </div>
</template>