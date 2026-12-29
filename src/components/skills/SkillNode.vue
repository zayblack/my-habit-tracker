<script setup lang="ts">
import { computed } from 'vue';
import type { Skill } from '../../types/skills';

const props = defineProps<{
  skill: Skill;
  position: { x: number; y: number };
  isUnlocked: boolean;
  canUnlock: boolean;
  branchColor: string;
}>();

const emit = defineEmits<{
  click: [skill: Skill];
}>();

const nodeClasses = computed(() => {
  const base = 'group absolute w-20 h-20 rounded-xl flex flex-col items-center justify-center cursor-pointer transition-all duration-300 transform focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-hunter-primary';

  if (props.isUnlocked) {
    return `${base} bg-gradient-to-br from-hunter-primary to-hunter-primaryGlow shadow-glow-blue scale-100`;
  }

  if (props.canUnlock) {
    return `${base} border-2 border-dashed hover:border-4 hover:scale-110`;
  }

  return `${base} bg-hunter-bg border-2 border-dashed border-hunter-border/50 opacity-60`;
});

const iconStyle = computed(() => ({
  fontSize: props.isUnlocked ? '1.75rem' : '1.5rem',
  filter: props.isUnlocked ? 'drop-shadow(0 0 8px currentColor)' : 'none',
}));

const statusLabel = computed(() => {
  if (props.isUnlocked) return 'unlocked';
  if (props.canUnlock) return `available for ${props.skill.cost} skill points`;
  return 'locked';
});

const ariaLabel = computed(
  () => `${props.skill.name}, tier ${props.skill.tier}, ${statusLabel.value}. View details`,
);
</script>

<template>
  <button
    type="button"
    :class="nodeClasses"
    :style="{
      left: `${position.x}px`,
      top: `${position.y}px`,
      borderColor: canUnlock ? branchColor : undefined,
      boxShadow: canUnlock ? `0 0 20px ${branchColor}80` : undefined,
    }"
    :aria-label="ariaLabel"
    @click="emit('click', skill)"
  >
    <!-- Tier Badge -->
    <span
      class="absolute -top-2 -right-2 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold font-mono"
      aria-hidden="true"
      :class="isUnlocked ? 'bg-hunter-gold text-hunter-bg' : 'bg-hunter-bg border border-hunter-border/50 text-hunter-textMuted'"
    >
      {{ skill.tier }}
    </span>

    <!-- Skill Icon -->
    <span class="flex-1 flex items-center justify-center" aria-hidden="true" :style="iconStyle">
      {{ skill.icon }}
    </span>

    <!-- Skill Name (on hover / focus) -->
    <span
      class="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-hunter-bg border border-hunter-border rounded text-xs font-mono whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity pointer-events-none z-10"
      aria-hidden="true"
    >
      {{ skill.name }}
    </span>

    <!-- Cost Badge -->
    <span
      v-if="!isUnlocked && canUnlock"
      class="absolute -bottom-2 left-1/2 -translate-x-1/2 px-1.5 py-0.5 bg-hunter-gold text-hunter-bg text-[10px] font-bold font-mono rounded"
      aria-hidden="true"
    >
      {{ skill.cost }} SP
    </span>

    <!-- Lock Icon -->
    <span v-if="!isUnlocked && !canUnlock" class="absolute inset-0 flex items-center justify-center pointer-events-none" aria-hidden="true">
      <svg class="w-6 h-6 text-hunter-textMuted/50" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
      </svg>
    </span>

    <!-- Prerequisite Indicators -->
    <span v-if="skill.prerequisites.length > 0 && !isUnlocked" class="absolute -top-2 -left-2 flex gap-1" aria-hidden="true">
      <span
        v-for="prereq in skill.prerequisites"
        :key="prereq"
        class="w-3 h-3 rounded-full border-2 bg-hunter-bg border-hunter-border"
      />
    </span>
  </button>
</template>
