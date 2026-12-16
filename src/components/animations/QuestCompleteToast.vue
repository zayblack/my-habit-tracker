<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import type { QuestCompleteAnimation } from '../../composables/useAnimations';
import { STAT_COLORS, STAT_ICONS } from '../../types';

const props = defineProps<{
  animation: QuestCompleteAnimation;
}>();

const emit = defineEmits<{
  close: [];
}>();

const isVisible = ref(true);
const progress = ref(100);
let intervalId: number;

onMounted(() => {
  const startTime = Date.now();
  const duration = 3000;
  
  intervalId = window.setInterval(() => {
    const elapsed = Date.now() - startTime;
    progress.value = Math.max(0, 100 - (elapsed / duration) * 100);
    if (progress.value <= 0) {
      clearInterval(intervalId);
    }
  }, 50);
  
  setTimeout(() => {
    isVisible.value = false;
    setTimeout(() => emit('close'), 300);
  }, duration);
});

onUnmounted(() => {
  clearInterval(intervalId);
});
</script>

<template>
  <Transition name="quest-toast">
    <div 
      v-show="isVisible"
      class="flex items-start gap-3 p-4 min-w-[320px] max-w-md rounded-xl border-2 backdrop-blur-sm animate-quest-complete"
      :class="[
        'border-hunter-primary bg-hunter-primary/10 shadow-glow-blue',
        'shadow-lg'
      ]"
    >
      <div class="flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center text-xl"
           :style="{ background: `linear-gradient(135deg, ${STAT_COLORS[props.animation.stat as keyof typeof STAT_COLORS] || '#a855f7'}30, ${STAT_COLORS[props.animation.stat as keyof typeof STAT_COLORS] || '#a855f7'}10)`, color: STAT_COLORS[props.animation.stat as keyof typeof STAT_COLORS] || '#a855f7' }">
        {{ STAT_ICONS[props.animation.stat as keyof typeof STAT_ICONS] || '❓' }}
      </div>
      
      <div class="flex-1 min-w-0">
        <p class="text-xs font-cinzel text-hunter-gold uppercase tracking-wider mb-1">Quest Complete</p>
        <p class="text-sm font-mono text-hunter-text">{{ props.animation.xp }} XP • {{ props.animation.stat }} increased</p>
      </div>
      
      <button 
        @click="$emit('close')"
        class="flex-shrink-0 text-hunter-textMuted hover:text-hunter-text transition-colors p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg"
      >
        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
      
      <!-- Progress bar -->
      <div class="absolute bottom-0 left-0 h-1 rounded-b-xl border-hunter-primary">
        <div 
          class="h-full rounded-b-xl bg-hunter-primary transition-all duration-50 ease-linear origin-left"
          :style="{ transform: `scaleX(${100 - progress}%)` }"
        />
      </div>
    </div>
  </Transition>
</template>