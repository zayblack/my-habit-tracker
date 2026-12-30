import { defineStore } from 'pinia';
import { ref, computed, watch } from 'vue';
import type { Gate, GateProgress, GateKey, GateReward, GateRequirement, GateType } from '../types';
import { GATE_TEMPLATES, generateObjectives } from '../types/gates';
import { generateId, startOfDay, startOfWeek } from '../utils/dates';
import { currentTime } from '../composables/useClock';
import { useHabitsStore } from './habits';
import { useHunterStore } from './hunter';
import { useNotificationsStore } from './notifications';

const RANK_ORDER = ['E', 'D', 'C', 'B', 'A', 'S'];
const BOSS_TEMPLATE_INDEX = GATE_TEMPLATES.findIndex(t => t.type === 'boss');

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
  const activeGates = computed(() => gates.value.filter(g => g.isActive && g.expiresAt > currentTime()));
  const completedGates = computed(() => gates.value.filter(g => g.completedAt !== null));
  const availableGates = computed(() => gates.value.filter(g => !g.isActive && g.expiresAt > currentTime()));
  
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

  function meetsRequirements(requirements: GateRequirement): boolean {
    // Check level requirement
    if (requirements.minLevel && hunterStore.state.level < requirements.minLevel) {
      return false;
    }
    // Check rank requirement
    if (requirements.minRank) {
      if (RANK_ORDER.indexOf(hunterStore.state.rank) < RANK_ORDER.indexOf(requirements.minRank)) {
        return false;
      }
    }
    // Check stat requirements
    if (requirements.requiredStats) {
      for (const [stat, value] of Object.entries(requirements.requiredStats)) {
        if (hunterStore.state.stats[stat as keyof typeof hunterStore.state.stats] < value) {
          return false;
        }
      }
    }
    return true;
  }

  function canEnterGate(gate: Gate): boolean {
    if (!meetsRequirements(gate.requirements)) return false;

    // Cooldown is tracked per gate template (same name), including the gate itself once cleared
    const now = currentTime();
    let lastCompletedAt: number | null = null;
    for (const other of gates.value) {
      if (other.name !== gate.name || other.completedAt === null) continue;
      if (lastCompletedAt === null || other.completedAt > lastCompletedAt) {
        lastCompletedAt = other.completedAt;
      }
    }
    if (lastCompletedAt !== null && now - lastCompletedAt < gate.cooldown) {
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

  function spawnSpecialGate(): Gate | null {
    const specialTemplates = GATE_TEMPLATES.filter(t => t.type === 'special');
    if (specialTemplates.length === 0) return null;
    const templateIndex = GATE_TEMPLATES.indexOf(specialTemplates[Math.floor(Math.random() * specialTemplates.length)]);
    return spawnGate(templateIndex);
  }

  const activeBossGate = computed(() => {
    const now = currentTime();
    return gates.value.find(g => g.type === 'boss' && g.isActive && g.completedAt === null && g.expiresAt > now) ?? null;
  });

  const canSummonBossGate = computed(() => {
    if (BOSS_TEMPLATE_INDEX === -1) return false;
    if (activeBossGate.value) return false;
    return meetsRequirements(GATE_TEMPLATES[BOSS_TEMPLATE_INDEX].requirements);
  });

  /** Spawns the boss gate when the hunter qualifies and no boss gate is already active. */
  function spawnBossGate(): Gate | null {
    if (BOSS_TEMPLATE_INDEX === -1) return null;
    if (activeBossGate.value) return null;
    if (!meetsRequirements(GATE_TEMPLATES[BOSS_TEMPLATE_INDEX].requirements)) return null;
    return spawnGate(BOSS_TEMPLATE_INDEX);
  }

  function updateGateProgress(gateId: string, objectiveId: string, progress: number) {
    const progressRecord = gateProgress.value.find(p => p.gateId === gateId);
    if (!progressRecord) return;

    const objective = progressRecord.objectives.find(o => o.id === objectiveId);
    if (!objective) return;

    const gate = gates.value.find(g => g.id === gateId);
    if (!gate) return;

    const clamped = Math.min(Math.max(progress, 0), objective.target);
    if (objective.current !== clamped) {
      objective.current = clamped;
      progressRecord.lastUpdated = Date.now();

      // Keep the gate's own objective view in sync (cards/detail read gate.objectives)
      const gateObjective = gate.objectives.find(o => o.id === objectiveId);
      if (gateObjective) gateObjective.current = clamped;
    }

    // Always evaluate completion, even when this objective's value didn't change, so a gate
    // whose objectives are all at target (e.g. after a sync) still completes.
    if (!gate.completedAt && progressRecord.objectives.every(o => o.current >= o.target)) {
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

  const eligibleSpecialTemplates = computed(() =>
    GATE_TEMPLATES.filter(t => t.type === 'special' && meetsRequirements(t.requirements)),
  );

  const canUseSpecialKey = computed(
    () => totalGateKeys.value > 0 && eligibleSpecialTemplates.value.length > 0,
  );

  /**
   * Consumes one Gate Key (the given one, or the first unused key) to summon a special gate
   * the hunter qualifies for. Returns the spawned gate, or null when no key/template is usable.
   */
  function useGateKeyForSpecial(keyId?: string): Gate | null {
    const key = keyId
      ? gateKeys.value.find(k => k.id === keyId && !k.usedAt)
      : gateKeys.value.find(k => !k.usedAt);
    if (!key) return null;

    const specialTemplates = eligibleSpecialTemplates.value;
    if (specialTemplates.length === 0) return null;

    const template = specialTemplates[Math.floor(Math.random() * specialTemplates.length)];
    key.usedAt = Date.now();
    return spawnGate(GATE_TEMPLATES.indexOf(template));
  }

  /**
   * Enters an active gate after verifying requirements/cooldown. Objectives already track
   * quest completions automatically, so entering confirms the hunt and syncs any progress.
   */
  function enterGate(gateId: string): boolean {
    const gate = gates.value.find(g => g.id === gateId);
    if (!gate || gate.completedAt || !gate.isActive || gate.expiresAt <= currentTime()) return false;
    if (!canEnterGate(gate)) return false;

    checkGateProgress();
    notificationsStore.show(
      'system',
      `Entered Gate: ${gate.name}`,
      'Objectives now track your quest completions automatically.',
      { gateId }
    );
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
      // Gates the hunter doesn't qualify for (level/rank/stats/cooldown) don't track progress
      if (!canEnterGate(gate)) continue;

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
    activeBossGate,
    canSummonBossGate,
    canUseSpecialKey,
    load,
    getPersistedState,
    meetsRequirements,
    canEnterGate,
    spawnGate,
    spawnDailyGates,
    spawnWeeklyGates,
    spawnSpecialGate,
    spawnBossGate,
    enterGate,
    updateGateProgress,
    completeGate,
    giveReward,
    addGateKey,
    useGateKey,
    useGateKeyForSpecial,
    checkGateProgress,
    claimRewards,
    initializeGates,
  };
});