import { ref, computed } from 'vue';

export interface LevelUpAnimation {
  show: boolean;
  level: number;
  rank?: string;
  statPoints?: number;
  type: 'level' | 'rank' | 'quest';
}

export interface QuestCompleteAnimation {
  show: boolean;
  xp: number;
  stat: string;
  statIcon: string;
}

export interface ToastAnimation {
  id: string;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error' | 'levelup' | 'rankup';
  duration: number;
}

export function useAnimations() {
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

    // Auto-hide after animation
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
      const idx = toasts.value.findIndex(t => t.id === id);
      if (idx !== -1) toasts.value.splice(idx, 1);
    }, duration);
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
    clearAll,
    // Convenience methods
    success: (msg: string, dur?: number) => showToast(msg, 'success', dur),
    info: (msg: string, dur?: number) => showToast(msg, 'info', dur),
    warning: (msg: string, dur?: number) => showToast(msg, 'warning', dur),
    error: (msg: string, dur?: number) => showToast(msg, 'error', dur),
    levelUp: (level: number, statPoints?: number, newRank?: string) => triggerLevelUp(level, statPoints, newRank),
    questComplete: (xp: number, stat: string, icon: string) => triggerQuestComplete(xp, stat, icon),
  };
}

// Animation CSS keyframes as string for injection
export const animationStyles = `
@keyframes levelUpBurst {
  0% { transform: scale(0.5); opacity: 0; }
  30% { transform: scale(1.2); opacity: 1; }
  50% { transform: scale(1); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}

@keyframes rankUpGlow {
  0% { box-shadow: 0 0 20px rgba(255, 215, 0, 0.5); }
  50% { box-shadow: 0 0 60px rgba(255, 215, 0, 1), 0 0 100px rgba(255, 215, 0, 0.5); }
  100% { box-shadow: 0 0 40px rgba(255, 215, 0, 0.7); }
}

@keyframes xpFly {
  0% { transform: translateY(0) scale(1); opacity: 1; }
  50% { transform: translateY(-100px) scale(1.5); opacity: 1; }
  100% { transform: translateY(-200px) scale(0.5); opacity: 0; }
}

@keyframes slideInUp {
  from { transform: translateY(100px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

@keyframes slideInDown {
  from { transform: translateY(-100px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

@keyframes pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.05); }
}

@keyframes shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-10px); }
  75% { transform: translateX(10px); }
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-10px); }
}

.animate-levelup {
  animation: levelUpBurst 0.8s cubic-bezier(0.4, 0, 0.2, 1);
}

.animate-rankup {
  animation: rankUpGlow 1.5s ease-in-out infinite;
}

.animate-xpfly {
  animation: xpFly 1.5s ease-out forwards;
}

.animate-slide-up {
  animation: slideInUp 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}

.animate-slide-down {
  animation: slideInDown 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}

.animate-pulse-gentle {
  animation: pulse 2s ease-in-out infinite;
}

.animate-shake {
  animation: shake 0.5s ease-in-out;
}

.animate-spin {
  animation: spin 1s linear infinite;
}

.animate-float {
  animation: float 3s ease-in-out infinite;
}

.toast-enter {
  animation: slideInDown 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.toast-leave {
  animation: slideInUp 0.3s cubic-bezier(0.4, 0, 0.2, 1) reverse;
}

.stat-bar-fill {
  transition: width 1s cubic-bezier(0.4, 0, 0.2, 1);
}

.xp-counter {
  transition: all 0.5s ease-out;
}

.quest-complete {
  animation: xpFly 1.5s ease-out forwards;
}

.level-up-overlay {
  animation: levelUpBurst 0.8s cubic-bezier(0.4, 0, 0.2, 1);
}

.rank-up-badge {
  animation: rankUpGlow 1.5s ease-in-out infinite;
}
`;