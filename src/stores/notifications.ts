import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { SystemNotification } from '../types';

export const useNotificationsStore = defineStore('notifications', () => {
  const notifications = ref<SystemNotification[]>([]);
  let notificationCounter = 0;

  const NOTIFICATION_DURATION = 4000;

  const templates = {
    quest_complete: (habitName: string, xp: number, stat: string) => ({
      type: 'quest_complete' as const,
      title: 'Quest Complete',
      message: `+${xp} XP • ${stat} increased`,
      data: { habitName, xp, stat },
    }),
    level_up: (newLevel: number) => ({
      type: 'level_up' as const,
      title: 'Level Up!',
      message: `You have reached Level ${newLevel}`,
      data: { level: newLevel },
    }),
    rank_up: (newRank: string) => ({
      type: 'rank_up' as const,
      title: 'Rank Up!',
      message: `Hunter Rank: ${newRank}`,
      data: { rank: newRank },
    }),
    stat_up: (stat: string, newValue: number) => ({
      type: 'stat_up' as const,
      title: 'Stat Increased',
      message: `${stat} is now ${newValue}`,
      data: { stat, value: newValue },
    }),
    shadow_extracted: (shadowName: string, rank: string) => ({
      type: 'shadow_extracted' as const,
      title: 'Shadow Extracted',
      message: `${shadowName} has joined your Shadow Army (Rank: ${rank})`,
      data: { shadowName, rank },
    }),
    skill_unlock: (skillName: string) => ({
      type: 'skill_unlock' as const,
      title: 'New Skill Unlocked',
      message: skillName,
      data: { skillName },
    }),
    system: (title: string, message: string, data?: Record<string, unknown>) => ({
      type: 'quest_complete' as const,
      title,
      message,
      data: data || {},
    }),
  };

  function show(template: keyof typeof templates, ...args: unknown[]) {
    const templateFn = templates[template];
    // @ts-expect-error - Template functions have different signatures
    const result = templateFn(...args);
    const { type, title, message, data } = result;
    
    const notification: SystemNotification = {
      id: `notif-${Date.now()}-${notificationCounter++}`,
      type,
      title,
      message,
      timestamp: Date.now(),
      read: false,
      data,
    };
    
    notifications.value.unshift(notification);
    
    setTimeout(() => {
      const index = notifications.value.findIndex(n => n.id === notification.id);
      if (index !== -1) {
        notifications.value.splice(index, 1);
      }
    }, NOTIFICATION_DURATION);
    
    if (notifications.value.length > 50) {
      notifications.value = notifications.value.slice(0, 50);
    }
    
    return notification;
  }

  function remove(id: string) {
    const index = notifications.value.findIndex(n => n.id === id);
    if (index !== -1) {
      notifications.value.splice(index, 1);
    }
  }

  function clearAll() {
    notifications.value = [];
  }

  function markRead(id: string) {
    const notif = notifications.value.find(n => n.id === id);
    if (notif) notif.read = true;
  }

  return {
    notifications,
    show,
    remove,
    clearAll,
    markRead,
    questComplete: (name: string, xp: number, stat: string) => show('quest_complete', name, xp, stat),
    levelUp: (level: number) => show('level_up', level),
    rankUp: (rank: string) => show('rank_up', rank),
    statUp: (stat: string, value: number) => show('stat_up', stat, value),
    shadowExtracted: (name: string, rank: string) => show('shadow_extracted', name, rank),
    skillUnlock: (name: string) => show('skill_unlock', name),
  };
});