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
  const base = 'absolute w-20 h-20 rounded-xl flex flex-col items-center justify-center cursor-pointer transition-all duration-300 transform';
  
  if (props.isUnlocked) {
    return `${base} bg-gradient-to-br from-hunter-primary to-hunter-primaryGlow shadow-glow-blue scale-100`;
  }
  
  if (props.canUnlock) {
    return `${base} border-2 border-dashed hover:border-4 hover:scale-110` + 
      ` border-${props.branchColor.replace('#', '')}`;
  }
  
  // Check if prerequisites are met
  const hasPrereqs = props.skill.prerequisites.length === 0 || true; // Simplified
  
  if (!hasPrereqs) {
    return `${base} bg-hunter-bg border-2 border-dashed border-red-500/50 opacity-50`;
  }
  
  return `${base} bg-hunter-bg border-2 border-dashed border-hunter-border/50 opacity-60`;
});

const iconStyle = computed(() => ({
  fontSize: props.isUnlocked ? '1.75rem' : '1.5rem',
  filter: props.isUnlocked ? 'drop-shadow(0 0 8px currentColor)' : 'none',
}));
</script>

<template>
  <div
    :class="nodeClasses"
    :style="{
      left: `${position.x}px`,
      top: `${position.y}px`,
      borderColor: canUnlock ? branchColor : undefined,
      boxShadow: canUnlock ? `0 0 20px ${branchColor}80` : undefined,
    }"
    @click="$emit('click', skill)"
    @mouseenter="() => {}"
  >
    <!-- Tier Badge -->
    <div class="absolute -top-2 -right-2 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold font-mono"
      :class="isUnlocked ? 'bg-hunter-gold text-hunter-bg' : 'bg-hunter-bg border border-hunter-border/50 text-hunter-textMuted'">
      {{ skill.tier }}
    </div>

    <!-- Skill Icon -->
    <div class="flex-1 flex items-center justify-center" :style="iconStyle">
      {{ skill.icon }}
    </div>

    <!-- Skill Name (on hover) -->
    <div class="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-hunter-bg border border-hunter-border rounded text-xs font-mono whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
      {{ skill.name }}
    </div>

    <!-- Cost Badge -->
    <div v-if="!isUnlocked && canUnlock" class="absolute -bottom-2 left-1/2 -translate-x-1/2 px-1.5 py-0.5 bg-hunter-gold text-hunter-bg text-[10px] font-bold font-mono rounded">
      {{ skill.cost }} SP
    </div>

    <!-- Lock Icon -->
    <div v-if="!isUnlocked && !canUnlock" class="absolute inset-0 flex items-center justify-center pointer-events-none">
      <svg class="w-6 h-6 text-hunter-textMuted/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
      </svg>
    </div>

    <!-- Prerequisite Indicators -->
    <div v-if="skill.prerequisites.length > 0 && !isUnlocked" class="absolute -top-2 -left-2 flex gap-1">
      <div 
        v-for="prereq in skill.prerequisites" 
        :key="prereq"
        class="w-3 h-3 rounded-full border-2"
        :class="[
          'bg-hunter-bg',
          'border-hunter-border'
        ]"
        title="Prerequisite required"
      />
    </div>
  </div>
</template>