<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import type { SystemNotification } from '../../types';

const DURATION = 5000;
const LEAVE_DURATION = 300;

interface Props {
  notification: SystemNotification;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  close: [id: string];
}>();

const isVisible = ref(true);
const progress = ref(100);
const remaining = ref(DURATION);
let startedAt = 0;
let paused = false;
let timeoutId: number | undefined;
let intervalId: number | undefined;
let closeTimerId: number | undefined;

interface ToastStyles {
  border: string;
  bg: string;
  icon: string;
  iconBg: string;
  glow: string;
  bar: string;
}

const typeStyles = computed<ToastStyles>(() => {
  switch (props.notification.type) {
    case 'quest_complete':
      return { border: 'border-hunter-primary', bg: 'bg-hunter-primary/10', icon: '✦', iconBg: 'bg-hunter-primary/20 text-hunter-primary', glow: 'shadow-glow-blue', bar: 'bg-hunter-primary' };
    case 'level_up':
      return { border: 'border-hunter-gold', bg: 'bg-hunter-gold/10', icon: '▲', iconBg: 'bg-hunter-gold/20 text-hunter-gold', glow: 'shadow-glow-gold', bar: 'bg-hunter-gold' };
    case 'rank_up':
      return { border: 'border-hunter-red', bg: 'bg-hunter-red/10', icon: '★', iconBg: 'bg-hunter-red/20 text-hunter-red', glow: 'shadow-glow-red', bar: 'bg-hunter-red' };
    case 'stat_up':
      return { border: 'border-hunter-primary', bg: 'bg-hunter-primary/10', icon: '⬆', iconBg: 'bg-hunter-primary/20 text-hunter-primary', glow: 'shadow-glow-blue', bar: 'bg-hunter-primary' };
    case 'shadow_extracted':
      return { border: 'border-hunter-red', bg: 'bg-hunter-red/10', icon: '◆', iconBg: 'bg-hunter-red/20 text-hunter-red', glow: 'shadow-glow-red', bar: 'bg-hunter-red' };
    case 'skill_unlock':
      return { border: 'border-hunter-gold', bg: 'bg-hunter-gold/10', icon: '✦', iconBg: 'bg-hunter-gold/20 text-hunter-gold', glow: 'shadow-glow-gold', bar: 'bg-hunter-gold' };
    case 'system':
      return { border: 'border-hunter-primary/60', bg: 'bg-hunter-card', icon: '◈', iconBg: 'bg-hunter-primary/15 text-hunter-primary', glow: 'shadow-glow-blue', bar: 'bg-hunter-primary' };
    default:
      return { border: 'border-hunter-border', bg: 'bg-hunter-card', icon: '●', iconBg: 'bg-hunter-border/30 text-hunter-textMuted', glow: '', bar: 'bg-hunter-textMuted' };
  }
});

function clearTimers() {
  if (timeoutId !== undefined) window.clearTimeout(timeoutId);
  if (intervalId !== undefined) window.clearInterval(intervalId);
  timeoutId = undefined;
  intervalId = undefined;
}

function startTimer() {
  clearTimers();
  startedAt = Date.now();
  timeoutId = window.setTimeout(() => {
    dismiss();
  }, remaining.value);
  intervalId = window.setInterval(() => {
    const elapsed = Date.now() - startedAt;
    progress.value = Math.max(0, ((remaining.value - elapsed) / DURATION) * 100);
  }, 50);
}

function pauseTimer() {
  if (paused || !isVisible.value) return;
  paused = true;
  clearTimers();
  remaining.value = Math.max(0, remaining.value - (Date.now() - startedAt));
  progress.value = (remaining.value / DURATION) * 100;
}

function resumeTimer() {
  if (!paused || !isVisible.value) return;
  paused = false;
  startTimer();
}

function handleFocusOut(event: FocusEvent) {
  const root = event.currentTarget as HTMLElement | null;
  const next = event.relatedTarget as Node | null;
  if (!root || (next && root.contains(next))) return;
  resumeTimer();
}

function dismiss() {
  if (!isVisible.value) return;
  clearTimers();
  isVisible.value = false;
  closeTimerId = window.setTimeout(() => emit('close', props.notification.id), LEAVE_DURATION);
}

onMounted(() => {
  startTimer();
});

onUnmounted(() => {
  clearTimers();
  if (closeTimerId !== undefined) window.clearTimeout(closeTimerId);
});
</script>

<template>
  <Transition name="toast-slide">
    <div
      v-show="isVisible"
      class="relative flex items-start gap-3 p-4 w-full max-w-md min-w-0 rounded-xl border-2 backdrop-blur-sm shadow-lg pointer-events-auto"
      :class="[
        typeStyles.border,
        typeStyles.bg,
        typeStyles.glow,
      ]"
      role="status"
      aria-live="polite"
      @mouseenter="pauseTimer"
      @mouseleave="resumeTimer"
      @focusin="pauseTimer"
      @focusout="handleFocusOut"
    >
      <div
        class="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-lg text-lg font-bold"
        aria-hidden="true"
        :class="typeStyles.iconBg"
      >
        {{ typeStyles.icon }}
      </div>

      <div class="flex-1 min-w-0">
        <p class="text-xs font-cinzel text-hunter-gold uppercase tracking-wider mb-1">{{ notification.title }}</p>
        <p class="text-sm font-mono text-hunter-text break-words">{{ notification.message }}</p>
      </div>

      <button
        type="button"
        @click="dismiss"
        class="flex-shrink-0 -my-2 -mr-2 flex items-center justify-center min-w-[44px] min-h-[44px] text-hunter-textMuted hover:text-hunter-text transition-colors rounded-lg"
        aria-label="Dismiss notification"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>

      <!-- Progress bar (decorative timer) -->
      <div class="absolute bottom-0 left-0 right-0 h-1 rounded-b-xl overflow-hidden" aria-hidden="true">
        <div
          class="h-full rounded-b-xl transition-all duration-50 ease-linear origin-left"
          :class="typeStyles.bar"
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
</style>
