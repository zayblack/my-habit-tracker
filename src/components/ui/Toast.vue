<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import type { SystemNotification } from '../../types';

interface Props {
  notification: SystemNotification;
  onClose: (id: string) => void;
}

const props = defineProps<Props>();

const isVisible = ref(true);
const progress = ref(100);
let intervalId: number;

const typeStyles = computed(() => {
  switch (props.notification.type) {
    case 'quest_complete':
      return { border: 'border-hunter-primary', bg: 'bg-hunter-primary/10', icon: '✦', glow: 'shadow-glow-blue' };
    case 'level_up':
      return { border: 'border-hunter-gold', bg: 'bg-hunter-gold/10', icon: '▲', glow: 'shadow-glow-gold' };
    case 'rank_up':
      return { border: 'border-hunter-red', bg: 'bg-hunter-red/10', icon: '★', glow: 'shadow-glow-red' };
    case 'stat_up':
      return { border: 'border-hunter-primary', bg: 'bg-hunter-primary/10', icon: '⬆', glow: 'shadow-glow-blue' };
    case 'shadow_extracted':
      return { border: 'border-hunter-red', bg: 'bg-hunter-red/10', icon: '◆', glow: 'shadow-glow-red' };
    case 'skill_unlock':
      return { border: 'border-hunter-gold', bg: 'bg-hunter-gold/10', icon: '✦', glow: 'shadow-glow-gold' };
    default:
      return { border: 'border-hunter-border', bg: 'bg-hunter-card', icon: '●', glow: '' };
  }
});

onMounted(() => {
  // Progress bar animation
  const startTime = Date.now();
  const duration = 4000;
  
  intervalId = window.setInterval(() => {
    const elapsed = Date.now() - startTime;
    progress.value = Math.max(0, 100 - (elapsed / duration) * 100);
    if (progress.value <= 0) {
      clearInterval(intervalId);
    }
  }, 50);
  
  // Auto close
  setTimeout(() => {
    isVisible.value = false;
    setTimeout(() => props.onClose(props.notification.id), 300);
  }, duration);
});

onUnmounted(() => {
  clearInterval(intervalId);
});
</script>

<template>
  <Transition name="toast-slide">
    <div 
      v-show="isVisible"
      class="flex items-start gap-3 p-4 min-w-[320px] max-w-md rounded-xl border-2 backdrop-blur-sm animate-toast-in"
      :class="[
        typeStyles.border,
        typeStyles.bg,
        typeStyles.glow,
        'shadow-lg'
      ]"
    >
      <div class="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-lg text-lg font-bold" :class="typeStyles.border.replace('border-', 'bg-')">
        {{ typeStyles.icon }}
      </div>
      
      <div class="flex-1 min-w-0">
        <p class="text-xs font-cinzel text-hunter-gold uppercase tracking-wider mb-1">{{ notification.title }}</p>
        <p class="text-sm font-mono text-hunter-text">{{ notification.message }}</p>
      </div>
      
      <button 
        @click="props.onClose(notification.id)"
        class="flex-shrink-0 text-hunter-textMuted hover:text-hunter-text transition-colors p-1"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
      
      <!-- Progress bar -->
      <div class="absolute bottom-0 left-0 h-1 rounded-b-xl" :class="typeStyles.border.replace('border-', 'bg-')">
        <div 
          class="h-full rounded-b-xl transition-all duration-50 ease-linear origin-left"
          :style="{ transform: `scaleX(${progress / 100})` }"
        />
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.toast-slide-enter-active,
.toast-slide-leave-active {
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
.toast-slide-enter-from {
  opacity: 0;
  transform: translateX(100px) scale(0.9);
}
.toast-slide-leave-to {
  opacity: 0;
  transform: translateX(100px) scale(0.9);
}
.animate-toast-in {
  animation: toastIn 0.3s cubic-bezier(0.4, 0, 0.2, 1) forwards;
}
@keyframes toastIn {
  from { opacity: 0; transform: translateX(100px) scale(0.9); }
  to { opacity: 1; transform: translateX(0) scale(1); }
}
</style>