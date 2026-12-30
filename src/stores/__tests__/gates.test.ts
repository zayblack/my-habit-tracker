import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { useGatesStore } from '../gates';
import { useHabitsStore } from '../habits';
import { useHunterStore } from '../hunter';
import { useNotificationsStore } from '../notifications';
import { GATE_TEMPLATES } from '../../types/gates';
import type { Gate, GateObjective, GateProgress, GateReward } from '../../types';

// Monday 2026-06-15 12:00 local time
const BASE = new Date(2026, 5, 15, 12, 0, 0).getTime();

/** Deterministic pseudo-random sequence so ids stay unique and spawn counts stay in range. */
function seedRandom(start = 1): void {
  let seed = start;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  });
}

function setup() {
  const habits = useHabitsStore();
  const hunter = useHunterStore();
  const notifications = useNotificationsStore();
  const gates = useGatesStore();
  return { habits, hunter, notifications, gates };
}

function createHabit(
  habits: ReturnType<typeof useHabitsStore>,
  name: string,
  difficulty: 'Easy' | 'Normal' | 'Hard' | 'S-Rank' = 'Hard',
  stat: 'STR' | 'AGI' | 'INT' | 'VIT' | 'SENSE' = 'STR',
) {
  return habits.createHabit({
    name,
    description: '',
    difficulty,
    frequency: 'Daily',
    stat,
  });
}

function makeGate(overrides: Partial<Gate> = {}): Gate {
  const objectives: GateObjective[] = overrides.objectives ?? [
    { id: 'obj_custom', type: 'complete_quests', target: 99, current: 0, description: 'Do quests' },
  ];
  return {
    id: 'custom-gate',
    name: 'Custom Gate',
    description: '',
    type: 'daily',
    difficulty: 'Normal',
    objectives,
    rewards: [],
    requirements: {},
    timeLimit: 86_400_000,
    cooldown: 0,
    spawnedAt: BASE,
    expiresAt: BASE + 86_400_000,
    completedAt: null,
    claimedAt: null,
    isActive: true,
    icon: '🚪',
    color: '#00d4ff',
    ...overrides,
  };
}

function makeProgress(gate: Gate): GateProgress {
  return {
    gateId: gate.id,
    objectives: gate.objectives.map((o) => ({ ...o, current: 0 })),
    startedAt: BASE,
    lastUpdated: BASE,
  };
}

describe('useGatesStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(BASE);
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('spawning', () => {
    it('spawns a gate from a template with generated objectives and zeroed progress', () => {
      const { gates, notifications } = setup();
      const template = GATE_TEMPLATES[0];

      const gate = gates.spawnGate(0)!;
      expect(gate).not.toBeNull();
      expect(gate.name).toBe(template.name);
      expect(gate.type).toBe('daily');
      expect(gate.isActive).toBe(true);
      expect(gate.completedAt).toBeNull();
      expect(gate.claimedAt).toBeNull();
      expect(gate.spawnedAt).toBe(BASE);
      expect(gate.expiresAt).toBe(BASE + template.timeLimit);
      expect(gate.objectives.map((o) => o.id)).toEqual(['obj_1', 'obj_2']);
      expect(gate.objectives.every((o) => o.current === 0)).toBe(true);

      expect(gates.gates).toEqual([gate]);
      expect(gates.gateProgress).toHaveLength(1);
      expect(gates.gateProgress[0].gateId).toBe(gate.id);
      expect(gates.gateProgress[0].objectives.map((o) => o.current)).toEqual([0, 0]);

      expect(notifications.notifications).toHaveLength(1);
      expect(notifications.notifications[0].title).toBe(`New Gate: ${template.name}`);
    });

    it('returns null for an invalid template index', () => {
      const { gates } = setup();
      expect(gates.spawnGate(-1)).toBeNull();
      expect(gates.spawnGate(GATE_TEMPLATES.length)).toBeNull();
      expect(gates.gates).toEqual([]);
    });

    it('spawns 2-3 daily gates', () => {
      seedRandom(7);
      const { gates } = setup();
      gates.spawnDailyGates();

      expect(gates.gates.length).toBeGreaterThanOrEqual(2);
      expect(gates.gates.length).toBeLessThanOrEqual(3);
      expect(gates.gates.every((g) => g.type === 'daily')).toBe(true);
      expect(gates.gateProgress).toHaveLength(gates.gates.length);
      expect(gates.activeGates).toHaveLength(gates.gates.length);
    });

    it('spawns one weekly gate and one special gate', () => {
      seedRandom(11);
      const { gates } = setup();
      gates.spawnWeeklyGates();
      expect(gates.gates).toHaveLength(1);
      expect(gates.gates[0].type).toBe('weekly');

      gates.spawnSpecialGate();
      expect(gates.gates).toHaveLength(2);
      expect(gates.gates[1].type).toBe('special');
    });

    it('initializeGates spawns daily and weekly gates once per period', () => {
      seedRandom(3);
      const { gates } = setup();
      gates.initializeGates();

      const daily = gates.gates.filter((g) => g.type === 'daily');
      const weekly = gates.gates.filter((g) => g.type === 'weekly');
      expect(daily.length).toBeGreaterThanOrEqual(2);
      expect(daily.length).toBeLessThanOrEqual(3);
      expect(weekly).toHaveLength(1);
      const total = gates.gates.length;

      // Calling again on the same day must not spawn duplicates
      gates.initializeGates();
      expect(gates.gates).toHaveLength(total);

      // A week later, new weekly (and daily) gates spawn
      vi.setSystemTime(BASE + 7 * 86_400_000);
      gates.initializeGates();
      expect(gates.gates.filter((g) => g.type === 'weekly')).toHaveLength(2);
      expect(gates.gates.length).toBeGreaterThan(total);
    });
  });

  describe('canEnterGate', () => {
    it('checks minimum level', () => {
      const { gates, hunter } = setup();
      const gate = gates.spawnGate(1)!; // Evening Patrol: minLevel 3

      expect(hunter.state.level).toBe(1);
      expect(gates.canEnterGate(gate)).toBe(false);

      hunter.state.level = 3;
      expect(gates.canEnterGate(gate)).toBe(true);
    });

    it('checks required stats', () => {
      const { gates, hunter } = setup();
      const gate = gates.spawnGate(2)!; // Shadow Hunt: minLevel 5, STR 15

      hunter.state.level = 5;
      expect(hunter.state.stats.STR).toBe(10);
      expect(gates.canEnterGate(gate)).toBe(false);

      hunter.state.stats.STR = 15;
      expect(gates.canEnterGate(gate)).toBe(true);
    });

    it('checks minimum rank', () => {
      const { gates, hunter } = setup();
      const gate = gates.spawnGate(7)!; // Gate of Trials: minLevel 20, minRank C

      hunter.state.level = 20;
      hunter.state.rank = 'E';
      expect(gates.canEnterGate(gate)).toBe(false);

      hunter.state.rank = 'D';
      expect(gates.canEnterGate(gate)).toBe(false);

      hunter.state.rank = 'C';
      expect(gates.canEnterGate(gate)).toBe(true);

      hunter.state.rank = 'S';
      expect(gates.canEnterGate(gate)).toBe(true);
    });

    it('enforces the gate cooldown after completion', () => {
      const { gates } = setup();
      const gate = gates.spawnGate(0)!; // cooldown 24h
      expect(gates.canEnterGate(gate)).toBe(true);

      gates.completeGate(gate.id);
      expect(gates.canEnterGate(gate)).toBe(false);

      vi.setSystemTime(BASE + gate.cooldown - 1);
      expect(gates.canEnterGate(gate)).toBe(false);

      vi.setSystemTime(BASE + gate.cooldown + 1);
      expect(gates.canEnterGate(gate)).toBe(true);
    });

    it('applies the cooldown across gates spawned from the same template', () => {
      const { gates } = setup();
      const first = gates.spawnGate(0)!;
      const second = gates.spawnGate(0)!;
      expect(gates.canEnterGate(second)).toBe(true);

      gates.completeGate(first.id);
      expect(gates.canEnterGate(second)).toBe(false);

      vi.setSystemTime(BASE + first.cooldown + 1);
      expect(gates.canEnterGate(second)).toBe(true);
    });
  });

  describe('entering gates, boss gates and keys', () => {
    it('enterGate refuses unknown, completed, expired or locked gates', () => {
      const { gates, notifications, hunter } = setup();
      expect(gates.enterGate('missing')).toBe(false);

      hunter.state.level = 3;
      const locked = gates.spawnGate(2)!; // Shadow Hunt requires level 5 + STR 15
      expect(gates.enterGate(locked.id)).toBe(false);
      expect(notifications.notifications).toHaveLength(1); // only the spawn notification

      const gate = gates.spawnGate(0)!;
      const before = notifications.notifications.length;
      expect(gates.enterGate(gate.id)).toBe(true);
      expect(notifications.notifications).toHaveLength(before + 1);
      expect(notifications.notifications[0].title).toBe(`Entered Gate: ${gate.name}`);

      gates.completeGate(gate.id);
      expect(gates.enterGate(gate.id)).toBe(false);

      // After the cooldown, an expired gate is still refused
      vi.setSystemTime(BASE + gate.cooldown + 1);
      hunter.state.level = 3;
      const expired = gates.spawnGate(1)!; // Evening Patrol: requires level 3
      vi.setSystemTime(expired.expiresAt + 1);
      expect(gates.enterGate(expired.id)).toBe(false);
    });

    it('enterGate syncs progress that already happened in the period', async () => {
      const { gates, habits } = setup();
      const gate = gates.spawnGate(0)!;
      const habit = createHabit(habits, 'Quest 1', 'Hard');
      habits.completeHabit(habit.id);
      await nextTick();
      expect(gate.objectives[0].current).toBe(1);

      expect(gates.enterGate(gate.id)).toBe(true);
      expect(gate.objectives[0].current).toBe(1);
    });

    it('spawns a boss gate only when qualified and none is active', () => {
      const { gates, hunter } = setup();
      expect(gates.canSummonBossGate).toBe(false);
      expect(gates.spawnBossGate()).toBeNull();

      hunter.state.level = 49;
      hunter.state.rank = 'S';
      expect(gates.spawnBossGate()).toBeNull();

      hunter.state.level = 50;
      hunter.state.rank = 'A';
      expect(gates.canSummonBossGate).toBe(true);
      const boss = gates.spawnBossGate();
      expect(boss).not.toBeNull();
      expect(boss?.type).toBe('boss');
      expect(boss?.name).toBe("Ant King's Lair");

      // Only one active boss gate at a time
      expect(gates.canSummonBossGate).toBe(false);
      expect(gates.spawnBossGate()).toBeNull();
      expect(gates.activeBossGate?.id).toBe(boss?.id);
    });

    it('useGateKeyForSpecial consumes one unused key and spawns an eligible special gate', () => {
      seedRandom(5);
      const { gates, hunter } = setup();
      expect(gates.useGateKeyForSpecial()).toBeNull();

      // Keys cannot be wasted on special gates the hunter does not qualify for
      gates.addGateKey(1);
      expect(gates.canUseSpecialKey).toBe(false);
      expect(gates.useGateKeyForSpecial()).toBeNull();
      expect(gates.totalGateKeys).toBe(1);

      hunter.state.level = 20;
      hunter.state.rank = 'C';
      expect(gates.canUseSpecialKey).toBe(true);

      gates.addGateKey(1);
      const spawned = gates.useGateKeyForSpecial();
      expect(spawned).not.toBeNull();
      expect(spawned?.type).toBe('special');
      expect(gates.gates).toContainEqual(spawned);
      expect(gates.totalGateKeys).toBe(1);

      // Unknown key id leaves keys untouched and spawns nothing
      const count = gates.gates.length;
      expect(gates.useGateKeyForSpecial('missing-key')).toBeNull();
      expect(gates.gates).toHaveLength(count);
      expect(gates.totalGateKeys).toBe(1);

      expect(gates.useGateKeyForSpecial()).not.toBeNull();
      expect(gates.totalGateKeys).toBe(0);
      expect(gates.useGateKeyForSpecial()).toBeNull();
    });
  });

  describe('progress tracking', () => {
    it('updates objective progress, clamps to the target and syncs the gate copy', () => {
      const { gates } = setup();
      const gate = gates.spawnGate(0)!; // obj_1 target 3, obj_2 target 100

      gates.updateGateProgress(gate.id, 'obj_1', 2);
      expect(gates.gateProgress[0].objectives[0].current).toBe(2);
      expect(gate.objectives[0].current).toBe(2);
      expect(gate.completedAt).toBeNull();

      gates.updateGateProgress(gate.id, 'obj_1', 500);
      expect(gates.gateProgress[0].objectives[0].current).toBe(3);
      expect(gate.objectives[0].current).toBe(3);

      // Unchanged progress is a no-op
      const before = gates.gateProgress[0].lastUpdated;
      gates.updateGateProgress(gate.id, 'obj_1', 3);
      expect(gates.gateProgress[0].lastUpdated).toBe(before);
    });

    it('ignores unknown gates and objectives', () => {
      const { gates } = setup();
      const gate = gates.spawnGate(0)!;
      expect(() => gates.updateGateProgress('missing', 'obj_1', 1)).not.toThrow();
      expect(() => gates.updateGateProgress(gate.id, 'missing', 1)).not.toThrow();
      expect(gate.objectives.every((o) => o.current === 0)).toBe(true);
    });

    it('completes a gate even when the last objective was already synced to its target', () => {
      const { gates } = setup();
      const gate = gates.spawnGate(0)!;
      // Simulate a resolved/synced objective whose reported value no longer changes
      gates.gateProgress[0].objectives[0].current = 3;
      gate.objectives[0].current = 3;
      gates.updateGateProgress(gate.id, 'obj_1', 3);
      expect(gate.completedAt).toBeNull();

      gates.updateGateProgress(gate.id, 'obj_2', 100);
      expect(gate.completedAt).toBe(BASE);
      expect(gate.isActive).toBe(false);
    });

    it('completes the gate when every objective reaches its target', () => {
      const { gates, notifications } = setup();
      const gate = gates.spawnGate(0)!;

      gates.updateGateProgress(gate.id, 'obj_1', 3);
      gates.updateGateProgress(gate.id, 'obj_2', 99);
      expect(gate.completedAt).toBeNull();
      expect(gate.isActive).toBe(true);

      gates.updateGateProgress(gate.id, 'obj_2', 100);
      expect(gate.completedAt).toBe(BASE);
      expect(gate.isActive).toBe(false);
      expect(gates.completedGates).toEqual([gate]);
      // Completed-but-unclaimed gates show up as available to claim
      expect(gates.availableGates).toEqual([gate]);
      expect(gates.activeGates).toEqual([]);
      expect(gates.completedGates).toHaveLength(1);

      const cleared = notifications.notifications.find((n) => n.title === `Gate Cleared: ${gate.name}`);
      expect(cleared).toBeDefined();
    });

    it('completeGate is idempotent and ignores unknown gates', () => {
      const { gates, notifications } = setup();
      const gate = gates.spawnGate(0)!;
      gates.completeGate('missing');

      gates.completeGate(gate.id);
      const completedAt = gate.completedAt;
      const count = notifications.notifications.length;

      vi.setSystemTime(BASE + 5_000);
      gates.completeGate(gate.id);
      expect(gate.completedAt).toBe(completedAt);
      expect(notifications.notifications).toHaveLength(count);
    });

    it('tracks a completed gate as no longer active but keeps expired active gates out of activeGates', () => {
      const { gates } = setup();
      const gate = gates.spawnGate(0)!;
      expect(gates.activeGates).toEqual([gate]);
      expect(gates.activeGateCount).toBe(1);

      vi.setSystemTime(gate.expiresAt + 1);
      // Time travel does not invalidate Vue computeds; nudge the reactive dep after moving the clock.
      gates.gates = [...gates.gates];
      expect(gates.activeGates).toEqual([]);
      expect(gates.activeGateCount).toBe(0);
    });
  });

  describe('checkGateProgress', () => {
    it('tracks complete_quests and earn_xp for daily gates and auto-completes them', () => {
      const { gates, habits } = setup();
      const gate = gates.spawnGate(0)!; // complete 3 quests (target 3), earn 100 XP (target 100)
      const h1 = createHabit(habits, 'Quest 1', 'Hard'); // 50 XP
      const h2 = createHabit(habits, 'Quest 2', 'Hard');
      const h3 = createHabit(habits, 'Quest 3', 'Hard');

      habits.completeHabit(h1.id);
      gates.checkGateProgress();
      expect(gate.objectives[0].current).toBe(1);
      expect(gate.objectives[1].current).toBe(50);
      expect(gate.completedAt).toBeNull();

      habits.completeHabit(h2.id);
      gates.checkGateProgress();
      expect(gate.objectives[0].current).toBe(2);
      expect(gate.objectives[1].current).toBe(100);
      expect(gate.completedAt).toBeNull(); // still needs a 3rd quest

      habits.completeHabit(h3.id);
      gates.checkGateProgress();
      expect(gate.objectives[0].current).toBe(3);
      expect(gate.objectives[1].current).toBe(100); // 150 earned XP clamped to the target
      expect(gate.completedAt).toBe(BASE);
      expect(gate.isActive).toBe(false);
    });

    it('re-evaluates automatically when quest completions change', async () => {
      const { gates, habits } = setup();
      const gate = gates.spawnGate(0)!;
      const h1 = createHabit(habits, 'Quest 1', 'Hard');
      const h2 = createHabit(habits, 'Quest 2', 'Hard');
      const h3 = createHabit(habits, 'Quest 3', 'Hard');

      habits.completeHabit(h1.id);
      habits.completeHabit(h2.id);
      habits.completeHabit(h3.id);
      await nextTick();

      expect(gate.objectives[0].current).toBe(3);
      expect(gate.completedAt).not.toBeNull();
    });

    it('only counts completions from the current day for daily gates', () => {
      const { gates, habits } = setup();
      const h1 = createHabit(habits, 'Quest 1', 'Hard');
      habits.completeHabit(h1.id); // yesterday

      vi.setSystemTime(BASE + 86_400_000); // next day
      const gate = gates.spawnGate(0)!;
      habits.completeHabit(h1.id); // today: 1 completion, 50 XP * 1.1 streak bonus = 55 XP
      gates.checkGateProgress();

      expect(gate.objectives[0].current).toBe(1);
      expect(gate.objectives[1].current).toBe(55);
    });

    it('counts weekly completions from Monday of the current week', () => {
      const { gates, habits, hunter } = setup();
      hunter.state.level = 5; // Weekly Trial requires level 5
      const h1 = createHabit(habits, 'Quest 1', 'Hard');
      habits.completeHabit(h1.id); // Monday this week

      vi.setSystemTime(BASE + 2 * 86_400_000); // Wednesday
      const gate = gates.spawnGate(4)!; // Weekly Trial: 20 quests, 1000 XP, 7-day streak
      // The weekly gate's period started Monday, so Monday's completion still counts
      gates.checkGateProgress();
      expect(gate.objectives[0].current).toBe(1);
      expect(gate.objectives[1].current).toBe(50);
    });

    it('does not track progress for gates whose requirements are not met yet', () => {
      const { gates, habits, hunter } = setup();
      const gate = gates.spawnGate(4)!; // Weekly Trial requires level 5
      const habit = createHabit(habits, 'Quest 1', 'Hard');
      habits.completeHabit(habit.id);
      gates.checkGateProgress();
      expect(gate.objectives[0].current).toBe(0);
      expect(gate.objectives[1].current).toBe(0);

      // Once the hunter qualifies, the period's existing completions are counted
      hunter.state.level = 5;
      gates.checkGateProgress();
      expect(gate.objectives[0].current).toBe(1);
      expect(gate.objectives[1].current).toBe(50);
    });

    it('tracks maintain_streak, specific_quest, earn_stat_xp and complete_difficulty objectives', () => {
      const { gates, habits } = setup();
      const strHabit = createHabit(habits, 'Lift', 'Hard', 'STR'); // 50 XP
      const intHabit = createHabit(habits, 'Study', 'Easy', 'INT'); // 10 XP

      const objectives: GateObjective[] = [
        { id: 'o_streak', type: 'maintain_streak', target: 7, current: 0, description: '' },
        { id: 'o_quest', type: 'specific_quest', target: 5, current: 0, description: '', questId: strHabit.id },
        { id: 'o_stat', type: 'earn_stat_xp', target: 500, current: 0, description: '', stat: 'STR' },
        { id: 'o_diff', type: 'complete_difficulty', target: 5, current: 0, description: '', difficulty: 'Hard' },
        { id: 'o_all', type: 'complete_quests', target: 50, current: 0, description: '' },
        { id: 'o_xp', type: 'earn_xp', target: 5000, current: 0, description: '' },
      ];
      const gate = makeGate({ id: 'objectives-gate', objectives });
      gates.load({ gates: [gate], progress: [makeProgress(gate)], keys: [] });

      habits.completeHabit(strHabit.id); // Hard STR: 50 XP
      habits.completeHabit(intHabit.id); // Easy INT: 10 XP
      // Set after completing (completing resets the habit's tracked streak to 1); 9 must clamp to 7
      strHabit.currentStreak = 9;
      gates.checkGateProgress();

      const current = Object.fromEntries(gate.objectives.map((o) => [o.id, o.current]));
      expect(current).toEqual({
        o_streak: 7, // clamped to target
        o_quest: 1,
        o_stat: 50,
        o_diff: 1, // only the Hard quest
        o_all: 2,
        o_xp: 60,
      });
    });

    it('skips expired, inactive and already completed gates', () => {
      const { gates, habits } = setup();
      const expired = gates.spawnGate(0)!;
      const inactive = gates.spawnGate(0)!;
      const completed = gates.spawnGate(0)!;

      inactive.isActive = false;
      completed.completedAt = BASE - 1;

      vi.setSystemTime(expired.expiresAt + 1);
      const habit = createHabit(habits, 'Quest', 'Hard');
      habits.completeHabit(habit.id);
      gates.checkGateProgress();

      expect(gates.gateProgress.find((p) => p.gateId === expired.id)?.objectives[0].current).toBe(0);
      expect(gates.gateProgress.find((p) => p.gateId === inactive.id)?.objectives[0].current).toBe(0);
      expect(gates.gateProgress.find((p) => p.gateId === completed.id)?.objectives[0].current).toBe(0);
    });
  });

  describe('rewards and keys', () => {
    it('giveReward applies XP rewards', () => {
      const { gates, hunter } = setup();
      expect(gates.giveReward({ type: 'xp', amount: 250, description: '' })).toBe('+250 XP');
      expect(hunter.state.totalXp).toBe(250);
      expect(gates.giveReward({ type: 'xp', amount: 1000, description: '' })).toBe('+1,000 XP');
      expect(hunter.state.totalXp).toBe(1250);
    });

    it('giveReward applies stat point rewards with singular/plural text', () => {
      const { gates, hunter } = setup();
      expect(gates.giveReward({ type: 'stat_points', amount: 1, description: '' })).toBe('+1 Stat Point');
      expect(gates.giveReward({ type: 'stat_points', amount: 3, description: '' })).toBe('+3 Stat Points');
      expect(hunter.state.statPoints).toBe(4);
    });

    it('giveReward applies gate key rewards', () => {
      const { gates } = setup();
      expect(gates.giveReward({ type: 'gate_key', amount: 1, description: '' })).toBe('+1 Gate Key');
      expect(gates.giveReward({ type: 'gate_key', amount: 2, description: '' })).toBe('+2 Gate Keys');
      expect(gates.gateKeys).toHaveLength(3);
      expect(gates.totalGateKeys).toBe(3);
      expect(gates.gateKeys.every((k) => k.name === 'Gate Key' && k.usedAt === null)).toBe(true);
    });

    it('giveReward surfaces descriptions for rewards without an inventory effect', () => {
      const { gates, hunter } = setup();
      const itemRewards: GateReward[] = [
        { type: 'shadow_fragment', amount: 2, description: '2 Shadow Fragments' },
        { type: 'xp_potion', amount: 1, description: '1 XP Potion' },
        { type: 'cosmetic', amount: 1, description: 'Title: "Polymath"' },
        { type: 'streak_freeze', amount: 1, description: 'Streak Freeze' },
      ];
      for (const reward of itemRewards) {
        expect(gates.giveReward(reward)).toBe(reward.description);
      }
      expect(gates.giveReward({ type: 'cosmetic', amount: 1, description: '' })).toBeNull();
      expect(gates.gateKeys).toEqual([]);
      expect(hunter.state.statPoints).toBe(0);
    });

    it('addGateKey adds unused keys and useGateKey consumes one at a time', () => {
      const { gates } = setup();
      const gate = gates.spawnGate(0)!;

      gates.addGateKey();
      expect(gates.totalGateKeys).toBe(1);
      gates.addGateKey(3);
      expect(gates.gateKeys).toHaveLength(4);
      expect(gates.totalGateKeys).toBe(4);

      const key = gates.gateKeys[0];
      expect(gates.useGateKey(gate.id, key.id)).toBe(true);
      expect(key.usedAt).toBe(BASE);
      expect(gates.totalGateKeys).toBe(3);

      // Same key cannot be reused
      expect(gates.useGateKey(gate.id, key.id)).toBe(false);
      // Unknown key or gate fail without consuming anything
      expect(gates.useGateKey(gate.id, 'missing-key')).toBe(false);
      expect(gates.useGateKey('missing-gate', gates.gateKeys[1].id)).toBe(false);
      expect(gates.totalGateKeys).toBe(3);
    });

    it('claimRewards only works for completed, unclaimed gates and applies every reward once', () => {
      const { gates, hunter, notifications } = setup();
      gates.spawnGate(0); // Morning Training: +200 XP, +1 Gate Key
      const gate = gates.gates[0];

      gates.claimRewards(gate.id);
      expect(gate.claimedAt).toBeNull();
      expect(hunter.state.totalXp).toBe(0);

      gates.updateGateProgress(gate.id, 'obj_1', 3);
      gates.updateGateProgress(gate.id, 'obj_2', 100);
      expect(gate.completedAt).not.toBeNull();

      gates.claimRewards(gate.id);
      expect(gate.claimedAt).toBe(BASE);
      expect(hunter.state.totalXp).toBe(200);
      expect(gates.gateKeys).toHaveLength(1);
      expect(gates.gateKeys[0].name).toBe('Gate Key');

      const claimedNote = notifications.notifications.find((n) => n.title === `Rewards Claimed: ${gate.name}`);
      expect(claimedNote?.message).toBe('+200 XP • +1 Gate Key');

      // Claiming twice does not double-apply rewards
      gates.claimRewards(gate.id);
      expect(hunter.state.totalXp).toBe(200);
      expect(gates.gateKeys).toHaveLength(1);
    });

    it('claimRewards reports when a gate has no effective rewards', () => {
      const { gates, notifications } = setup();
      const gate = makeGate({
        id: 'cosmetic-gate',
        rewards: [{ type: 'cosmetic', amount: 1, description: '' }],
        completedAt: BASE,
        isActive: false,
      });
      gates.load({ gates: [gate], progress: [], keys: [] });

      gates.claimRewards(gate.id);
      expect(gate.claimedAt).toBe(BASE);
      const note = notifications.notifications.find((n) => n.title === 'Rewards Claimed: Custom Gate');
      expect(note?.message).toBe('All rewards claimed');
    });

    it('claimRewards ignores unknown gates', () => {
      const { gates } = setup();
      expect(() => gates.claimRewards('missing')).not.toThrow();
    });
  });

  describe('load / persistence', () => {
    it('loads persisted gates, progress and keys', () => {
      const { gates } = setup();
      const gate = makeGate({ objectives: [{ id: 'o1', type: 'complete_quests', target: 3, current: 1, description: '' }] });
      const progress = makeProgress(gate);

      gates.load({ gates: [gate], progress: [progress], keys: [] });
      expect(gates.isLoaded).toBe(true);
      expect(gates.gates).toEqual([gate]);
      expect(gates.gateProgress).toEqual([progress]);
    });

    it('returns detached copies from getPersistedState', () => {
      const { gates } = setup();
      gates.spawnGate(0);
      gates.addGateKey(2);
      const snapshot = gates.getPersistedState();
      expect(snapshot.gates).toHaveLength(1);
      expect(snapshot.progress).toHaveLength(1);
      expect(snapshot.keys).toHaveLength(2);

      snapshot.gates.pop();
      snapshot.keys.pop();
      expect(gates.gates).toHaveLength(1);
      expect(gates.gateKeys).toHaveLength(2);
    });
  });
});
