import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { LevelUpAnimation, QuestCompleteAnimation, ToastAnimation } from '../composables/useAnimations';

export const useAnimationStore = defineStore('animations', () => {
  const levelUpAnim = ref<LevelUpAnimation>({
    show: false,
    level: 1,
    type: 'level'
  });

  const questCompleteAnim = ref<QuestCompleteAnimation>({
    show: false,
    xp: 0,
    stat: '',
    statIcon: ''
  });

  const toasts = ref<ToastAnimation[]>([]);

  const isAnimating = computed(() => 
    levelUpAnim.value.show || questCompleteAnim.value.show || toasts.value.length > 0
  );

  function triggerLevelUp(level: number, statPoints = 0, newRank?: string) {
    levelUpAnim.value = {
      show: true,
      level,
      rank: newRank,
      statPoints,
      type: newRank ? 'rank' : 'level'
    };

    setTimeout(() => {
      levelUpAnim.value.show = false;
    }, 3000);
  }

  function triggerQuestComplete(xp: number, stat: string, statIcon: string) {
    questCompleteAnim.value = {
      show: true,
      xp,
      stat,
      statIcon
    };

    setTimeout(() => {
      questCompleteAnim.value.show = false;
    }, 2000);
  }

  function showToast(message: string, type: ToastAnimation['type'] = 'info', duration = 3000) {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const toast: ToastAnimation = {
      id,
      message,
      type,
      duration
    };
    
    toasts.value.push(toast);
    
    setTimeout(() => {
      const idx = toasts.value.findIndex(t => t.id === toast.id);
      if (idx !== -1) toasts.value.splice(idx, 1);
    }, duration);
  }

  function removeToast(id: string) {
    const idx = toasts.value.findIndex(t => t.id === id);
    if (idx !== -1) toasts.value.splice(idx, 1);
  }

  function clearAll() {
    levelUpAnim.value.show = false;
    questCompleteAnim.value.show = false;
    toasts.value = [];
  }

  return {
    levelUpAnim,
    questCompleteAnim,
    toasts,
    isAnimating,
    triggerLevelUp,
    triggerQuestComplete,
    showToast,
    removeToast,
    clearAll,
    // Convenience methods
    success: (msg: string, dur?: number) => showToast(msg, 'success', dur),
    info: (msg: string, dur?: number) => showToast(msg, 'info', dur),
    warning: (msg: string, dur?: number) => showToast(msg, 'warning', dur),
    error: (msg: string, dur?: number) => showToast(msg, 'error', dur),
    levelUp: (level: number, statPoints?: number, newRank?: string) => triggerLevelUp(level, statPoints, newRank),
    questComplete: (xp: number, stat: string, icon: string) => triggerQuestComplete(xp, stat, icon),
  };
});