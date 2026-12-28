import { defineStore } from 'pinia';
import { ref, computed, watch } from 'vue';
import type { Gate, GateProgress, GateKey, GateReward, GateType } from '../types';
import { GATE_TEMPLATES, generateObjectives } from '../types/gates';
import { generateId, startOfDay, startOfWeek } from '../utils/dates';
import { useHabitsStore } from './habits';
import { useHunterStore } from './hunter';
import { useNotificationsStore } from './notifications';

export const useGatesStore = defineStore('gates', () => {
  const habitsStore = useHabitsStore();
  const hunterStore = useHunterStore();
  const notificationsStore = useNotificationsStore();

  // State
  const gates = ref<Gate[]>([]);
  const gateProgress = ref<GateProgress[]>([]);
  const gateKeys = ref<GateKey[]>([]);
  const isLoaded = ref(false);

  // Computed
  const activeGates = computed(() => gates.value.filter(g => g.isActive && g.expiresAt > Date.now()));
  const completedGates = computed(() => gates.value.filter(g => g.completedAt !== null));
  const availableGates = computed(() => gates.value.filter(g => !g.isActive && g.expiresAt > Date.now()));
  
  const gatesByType = computed(() => {
    const grouped: Record<GateType, Gate[]> = {
      daily: [], weekly: [], special: [], boss: [],
    };
    for (const gate of activeGates.value) {
      grouped[gate.type].push(gate);
    }
    return grouped;
  });

  const totalGateKeys = computed(() => gateKeys.value.filter(k => !k.usedAt).length);
  const activeGateCount = computed(() => activeGates.value.length);
  const completedGateCount = computed(() => completedGates.value.length);

  // Actions
  function load(state?: { gates: Gate[]; progress: GateProgress[]; keys: GateKey[] }) {
    if (state) {
      gates.value = state.gates || [];
      gateProgress.value = state.progress || [];
      gateKeys.value = state.keys || [];
    }
    isLoaded.value = true;
  }

  function getPersistedState() {
    return {
      gates: [...gates.value],
      progress: [...gateProgress.value],
      keys: [...gateKeys.value],
    };
  }

  function canEnterGate(gate: Gate): boolean {
    // Check level requirement
    if (gate.requirements.minLevel && hunterStore.state.level < gate.requirements.minLevel) {
      return false;
    }
    // Check rank requirement
    if (gate.requirements.minRank) {
      const rankOrder = ['E', 'D', 'C', 'B', 'A', 'S'];
      if (rankOrder.indexOf(hunterStore.state.rank) < rankOrder.indexOf(gate.requirements.minRank)) {
        return false;
      }
    }
    // Check stat requirements
    if (gate.requirements.requiredStats) {
      for (const [stat, value] of Object.entries(gate.requirements.requiredStats)) {
        if (hunterStore.state.stats[stat as keyof typeof hunterStore.state.stats] < value) {
          return false;
        }
      }
    }
    // Check cooldown
    const lastCompleted = gates.value.find(g => g.id === gate.id && g.completedAt);
    if (lastCompleted && lastCompleted.completedAt && Date.now() - lastCompleted.completedAt < gate.cooldown) {
      return false;
    }
    return true;
  }

  function spawnGate(templateIndex: number): Gate | null {
    const template = GATE_TEMPLATES[templateIndex];
    if (!template) return null;

    const gate: Gate = {
      ...template,
      id: generateId(),
      objectives: generateObjectives(template),
      spawnedAt: Date.now(),
      expiresAt: Date.now() + template.timeLimit,
      completedAt: null,
      claimedAt: null,
      isActive: true,
    };

    gates.value.push(gate);
    
    // Initialize progress
    gateProgress.value.push({
      gateId: gate.id,
      objectives: gate.objectives.map(o => ({ ...o, current: 0 })),
      startedAt: Date.now(),
      lastUpdated: Date.now(),
    });

    // Notification
    notificationsStore.show('system', `New Gate: ${gate.name}`, `${template.difficulty} ${template.type} Gate`, { gateId: gate.id });

    return gate;
  }

  function spawnDailyGates() {
    // Clear expired daily gates
    gates.value = gates.value.filter(g => !(g.type === 'daily' && g.expiresAt < Date.now()));
    
    // Spawn 2-3 daily gates
    const dailyTemplates = GATE_TEMPLATES.filter(t => t.type === 'daily');
    const count = 2 + Math.floor(Math.random() * 2); // 2-3 gates
    const shuffled = [...dailyTemplates].sort(() => 0.5 - Math.random());
    
    for (let i = 0; i < Math.min(count, shuffled.length); i++) {
      const templateIndex = GATE_TEMPLATES.indexOf(shuffled[i]);
      spawnGate(templateIndex);
    }
  }

  function spawnWeeklyGates() {
    // Clear expired weekly gates
    gates.value = gates.value.filter(g => !(g.type === 'weekly' && g.expiresAt < Date.now()));
    
    // Spawn 1 weekly gate
    const weeklyTemplates = GATE_TEMPLATES.filter(t => t.type === 'weekly');
    if (weeklyTemplates.length > 0) {
      const templateIndex = GATE_TEMPLATES.indexOf(weeklyTemplates[Math.floor(Math.random() * weeklyTemplates.length)]);
      spawnGate(templateIndex);
    }
  }

  function spawnSpecialGate() {
    const specialTemplates = GATE_TEMPLATES.filter(t => t.type === 'special');
    if (specialTemplates.length > 0) {
      const templateIndex = GATE_TEMPLATES.indexOf(specialTemplates[Math.floor(Math.random() * specialTemplates.length)]);
      spawnGate(templateIndex);
    }
  }

  function updateGateProgress(gateId: string, objectiveId: string, progress: number) {
    const progressRecord = gateProgress.value.find(p => p.gateId === gateId);
    if (!progressRecord) return;

    const objective = progressRecord.objectives.find(o => o.id === objectiveId);
    if (!objective) return;

    const clamped = Math.min(progress, objective.target);
    if (objective.current === clamped) return;

    objective.current = clamped;
    progressRecord.lastUpdated = Date.now();

    // Keep the gate's own objective view in sync (cards/detail read gate.objectives)
    const gate = gates.value.find(g => g.id === gateId);
    const gateObjective = gate?.objectives.find(o => o.id === objectiveId);
    if (gateObjective) gateObjective.current = clamped;

    // Check if all objectives completed
    const allComplete = progressRecord.objectives.every(o => o.current >= o.target);
    if (allComplete) {
      completeGate(gateId);
    }
  }

  function completeGate(gateId: string) {
    const gate = gates.value.find(g => g.id === gateId);
    if (!gate || gate.completedAt) return;

    gate.completedAt = Date.now();
    gate.isActive = false;

    notificationsStore.show('system', `Gate Cleared: ${gate.name}`, 'Claim your rewards in the Gates menu.', { gateId });
  }

  /**
   * Applies a single gate reward and returns a human-readable summary (or null if it has no effect).
   */
  function giveReward(reward: GateReward): string | null {
    switch (reward.type) {
      case 'xp':
        hunterStore.addXp(reward.amount);
        return `+${reward.amount.toLocaleString()} XP`;
      case 'stat_points':
        hunterStore.state.statPoints += reward.amount;
        return `+${reward.amount} Stat Point${reward.amount === 1 ? '' : 's'}`;
      case 'gate_key':
        addGateKey(reward.amount);
        return `+${reward.amount} Gate Key${reward.amount === 1 ? '' : 's'}`;
      case 'xp_potion':
      case 'shadow_fragment':
      case 'cosmetic':
      case 'streak_freeze':
        // No inventory system yet — surface the reward description instead of silently dropping it
        return reward.description || null;
      default:
        return null;
    }
  }

  function addGateKey(amount: number = 1) {
    for (let i = 0; i < amount; i++) {
      gateKeys.value.push({
        id: generateId(),
        name: 'Gate Key',
        description: 'Unlocks a special gate',
        gateType: 'special',
        rarity: 'Uncommon',
        obtainedAt: Date.now(),
        usedAt: null,
      });
    }
  }

  function useGateKey(gateId: string, keyId: string): boolean {
    const keyIndex = gateKeys.value.findIndex(k => k.id === keyId && !k.usedAt);
    if (keyIndex === -1) return false;

    const gate = gates.value.find(g => g.id === gateId);
    if (!gate) return false;

    gateKeys.value[keyIndex].usedAt = Date.now();
    return true;
  }

  function gatePeriodStart(gate: Gate): number {
    if (gate.type === 'daily') return startOfDay().getTime();
    if (gate.type === 'weekly') return startOfWeek().getTime();
    return gate.spawnedAt; // special / boss gates run from when they spawned
  }

  function checkGateProgress() {
    const now = Date.now();
    const difficultyOrder = ['Easy', 'Normal', 'Hard', 'S-Rank'];

    // Update progress based on habit completion
    for (const progress of gateProgress.value) {
      const gate = gates.value.find(g => g.id === progress.gateId);
      if (!gate || gate.completedAt || !gate.isActive || gate.expiresAt <= now) continue;

      const periodStart = gatePeriodStart(gate);
      const periodCompletions = habitsStore.completions.filter(
        c => c.completedAt >= periodStart && c.completedAt <= now
      );

      for (const objective of progress.objectives) {
        let current = 0;

        switch (objective.type) {
          case 'complete_quests':
            current = periodCompletions.length;
            break;
          case 'earn_xp':
            current = periodCompletions.reduce((sum, c) => sum + c.xpGained, 0);
            break;
          case 'maintain_streak':
            current = habitsStore.habits.reduce((max, h) => Math.max(max, h.currentStreak), 0);
            break;
          case 'specific_quest':
            current = periodCompletions.filter(c => c.habitId === objective.questId).length;
            break;
          case 'earn_stat_xp':
            current = periodCompletions.reduce((sum, c) => {
              const habit = habitsStore.habits.find(h => h.id === c.habitId);
              return habit && habit.stat === objective.stat ? sum + c.xpGained : sum;
            }, 0);
            break;
          case 'complete_difficulty': {
            const minIndex = objective.difficulty ? difficultyOrder.indexOf(objective.difficulty) : 0;
            current = periodCompletions.filter(c => {
              const habit = habitsStore.habits.find(h => h.id === c.habitId);
              return habit && difficultyOrder.indexOf(habit.difficulty) >= minIndex;
            }).length;
            break;
          }
        }

        if (current !== objective.current) {
          updateGateProgress(progress.gateId, objective.id, current);
        }
      }
    }
  }

  function claimRewards(gateId: string) {
    const gate = gates.value.find(g => g.id === gateId);
    if (!gate || !gate.completedAt || gate.claimedAt) return;

    gate.claimedAt = Date.now();
    const granted: string[] = [];
    for (const reward of gate.rewards) {
      const summary = giveReward(reward);
      if (summary) granted.push(summary);
    }
    notificationsStore.show(
      'system',
      `Rewards Claimed: ${gate.name}`,
      granted.length > 0 ? granted.join(' • ') : 'All rewards claimed',
      { gateId }
    );
  }

  // Auto-spawn gates on load
  function initializeGates() {
    const todayStart = startOfDay().getTime();
    const weekStart = startOfWeek().getTime();

    // Check if daily gates exist for today
    const hasDaily = gates.value.some(g => g.type === 'daily' && g.spawnedAt >= todayStart);
    if (!hasDaily) spawnDailyGates();

    // Check if weekly gates exist for this week
    const hasWeekly = gates.value.some(g => g.type === 'weekly' && g.spawnedAt >= weekStart);
    if (!hasWeekly) spawnWeeklyGates();

    // Reflect any quest progress that already happened
    checkGateProgress();
  }

  // Re-evaluate gate objectives whenever quest completions or streaks change
  watch(
    () => [
      habitsStore.completions.length,
      habitsStore.completions.reduce((sum, c) => sum + c.xpGained, 0),
      habitsStore.habits.map(h => `${h.id}:${h.currentStreak}`).join(','),
    ],
    () => checkGateProgress()
  );

  return {
    gates,
    gateProgress,
    gateKeys,
    isLoaded,
    activeGates,
    completedGates,
    availableGates,
    gatesByType,
    totalGateKeys,
    activeGateCount,
    completedGateCount,
    load,
    getPersistedState,
    canEnterGate,
    spawnGate,
    spawnDailyGates,
    spawnWeeklyGates,
    spawnSpecialGate,
    updateGateProgress,
    completeGate,
    giveReward,
    addGateKey,
    useGateKey,
    checkGateProgress,
    claimRewards,
    initializeGates,
  };
});