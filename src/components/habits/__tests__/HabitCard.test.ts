// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import HabitCard from '../HabitCard.vue';
import { useHabitsStore } from '../../../stores/habits';
import { useHunterStore } from '../../../stores/hunter';
import { useNotificationsStore } from '../../../stores/notifications';
import { useSFX } from '../../../stores';
import { refreshClock } from '../../../composables/useClock';
import type { Habit, HabitInput } from '../../../types';

const BASE = new Date(2026, 5, 15, 12, 0, 0).getTime();

function mountCard(habit: Habit, props: Record<string, unknown> = {}) {
  return mount(HabitCard, {
    props: {
      habit,
      isTodayQuest: true,
      completedToday: false,
      streak: 0,
      xpReward: 25,
      ...props,
    },
  });
}

describe('HabitCard', () => {
  let sfx: ReturnType<typeof useSFX>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(BASE);
    setActivePinia(createPinia());
    sfx = useSFX();
    sfx.setConfig({ enabled: false });
  });

  afterEach(() => {
    sfx.setConfig({ enabled: true });
    vi.useRealTimers();
  });

  function createHabit(overrides: Partial<HabitInput> = {}) {
    const habitsStore = useHabitsStore();
    return habitsStore.createHabit({
      name: 'Morning Run',
      description: 'Run 5k',
      difficulty: 'Normal',
      frequency: 'Daily',
      stat: 'STR',
      ...overrides,
    });
  }

  it('completes a quest, awards hunter XP and records a snapshotted completion', async () => {
    const habit = createHabit();
    const hunterStore = useHunterStore();
    const habitsStore = useHabitsStore();
    const notificationsStore = useNotificationsStore();
    const questSpy = vi.spyOn(notificationsStore, 'questComplete');

    const wrapper = mountCard(habit);
    const button = wrapper.get('button[aria-label="Complete Morning Run"]');
    await button.trigger('click');

    expect(habitsStore.completions).toHaveLength(1);
    expect(habitsStore.completions[0]).toMatchObject({
      habitId: habit.id,
      habitName: 'Morning Run',
      difficulty: 'Normal',
      stat: 'STR',
      xpGained: 25,
    });
    expect(hunterStore.state.totalXp).toBe(25);
    expect(questSpy).toHaveBeenCalledWith('Morning Run', 25, '💪 STR');
    expect(habitsStore.habits[0].currentStreak).toBe(1);
  });

  it('undoes today\'s completion and reverses the XP that was awarded', async () => {
    const habit = createHabit();
    const hunterStore = useHunterStore();
    const habitsStore = useHabitsStore();
    const notificationsStore = useNotificationsStore();

    const completeWrapper = mountCard(habit);
    await completeWrapper.get('button[aria-label="Complete Morning Run"]').trigger('click');
    completeWrapper.unmount();
    expect(hunterStore.state.totalXp).toBe(25);

    const undoSpy = vi.spyOn(notificationsStore, 'show');
    const undoWrapper = mountCard(habitsStore.habits[0], { completedToday: true, streak: 1 });
    const undoButton = undoWrapper.get('button[aria-label="Undo completing Morning Run"]');
    expect(undoButton.text()).toContain('Undo');

    await undoButton.trigger('click');
    expect(habitsStore.completions).toEqual([]);
    expect(hunterStore.state.totalXp).toBe(0);
    expect(undoSpy).toHaveBeenCalledWith(
      'system',
      'Quest Undone',
      'Morning Run • -25 XP',
    );
  });

  it('shows the projected reward that includes matching shadow bonuses', () => {
    const habit = createHabit();
    const wrapper = mountCard(habit, { xpReward: 27 });
    expect(wrapper.text()).toContain('+27 XP');
  });

  it('uses streak scaling for the displayed XP reward', () => {
    const habit = createHabit();
    const wrapper = mountCard(habit, { streak: 3, xpReward: 30 });
    expect(wrapper.text()).toContain('+30 XP');
    expect(wrapper.text()).toContain('days');
  });

  it('shows schedule-aware streak units', () => {
    const habit = createHabit({ frequency: 'MWF' });
    const wrapper = mountCard(habit, { streak: 3 });
    expect(wrapper.text()).toContain('MWF');
    expect(wrapper.text()).toContain('sessions');
  });

  it('locks MWF quests on rest days and shows the next due day', async () => {
    const habit = createHabit({ frequency: 'MWF' });
    const habitsStore = useHabitsStore();
    const wrapper = mountCard(habit, {
      restDay: true,
      restDayMessage: 'Rest day • Next: Wed',
      streak: 2,
    });

    expect(wrapper.text()).toContain('Rest day • Next: Wed');
    const button = wrapper.get('button[aria-label^="Morning Run is locked on a rest day"]');
    expect(button.attributes('disabled')).toBeDefined();
    expect(button.text()).toContain('Rest Day');
    await button.trigger('click');
    expect(habitsStore.completions).toHaveLength(0);
    expect(habitsStore.uncompleteHabit(habit.id)).toBeNull();
  });

  it('shows BiMonthly progress and only offers Undo as the primary action at 2/2', () => {
    const habit = createHabit({ frequency: 'BiMonthly' });

    const partial = mountCard(habit, {
      completedToday: false,
      completionCount: 1,
      periodTarget: 2,
      streak: 0,
    });
    expect(partial.text()).toContain('2X MONTH');
    expect(partial.text()).toContain('1/2 this month');
    expect(partial.find('button[aria-label="Complete Morning Run"]').exists()).toBe(true);
    expect(partial.find('button[aria-label="Undo last completion for Morning Run"]').exists()).toBe(true);
    partial.unmount();

    const done = mountCard(habit, {
      completedToday: true,
      completionCount: 2,
      periodTarget: 2,
      streak: 1,
    });
    expect(done.text()).toContain('2/2 this month');
    expect(done.text()).toContain('month');
    expect(done.find('button[aria-label="Complete Morning Run"]').exists()).toBe(false);
    expect(done.find('button[aria-label="Undo completing Morning Run"]').exists()).toBe(true);
  });

  it('shows sequential chain stages, bonus, and stage-aware Complete/Undo actions', async () => {
    const habit = createHabit({ frequency: 'Daily', chainLength: 3 });
    const habitsStore = useHabitsStore();
    const hunterStore = useHunterStore();

    const start = mountCard(habit, { completionCount: 0, periodTarget: 3 });
    expect(start.get('[data-testid="chain-badge"]').text()).toContain('0/3 stages • Next: Stage 1/3');
    expect(start.get('[data-testid="chain-bonus"]').text()).toContain('Full chain +12 XP');
    expect(start.find('button[aria-label="Undo last stage for Morning Run"]').exists()).toBe(false);

    const stage1 = start.get('button[aria-label="Complete Stage 1/3 for Morning Run"]');
    expect(stage1.text()).toContain('Complete Stage 1/3');
    await stage1.trigger('click');
    expect(habitsStore.completions).toHaveLength(1);
    expect(habitsStore.completions[0]).toMatchObject({ chainStage: 1, chainSize: 3, xpGained: 25 });
    expect(hunterStore.state.totalXp).toBe(25);
    expect(habitsStore.habits[0].currentStreak).toBe(0); // partial chain does not extend the streak
    start.unmount();

    // Partial chain (1/3): both Undo and the next stage are offered.
    const partial = mountCard(habit, { completionCount: 1, periodTarget: 3 });
    expect(partial.get('[data-testid="chain-badge"]').text()).toContain('1/3 stages • Next: Stage 2/3');
    expect(partial.find('button[aria-label="Complete Stage 2/3 for Morning Run"]').exists()).toBe(true);
    const undo = partial.get('button[aria-label="Undo last stage for Morning Run"]');
    expect(undo.text()).toContain('Undo');
    await undo.trigger('click');
    expect(habitsStore.completions).toHaveLength(0);
    expect(hunterStore.state.totalXp).toBe(0);
    partial.unmount();
  });

  it('awards each stage and only offers Undo on a completed chain, reversing the bonus on undo', async () => {
    const habit = createHabit({ frequency: 'Daily', chainLength: 2 });
    const habitsStore = useHabitsStore();
    const hunterStore = useHunterStore();

    const first = mountCard(habit, { completionCount: 0, periodTarget: 2 });
    await first.get('button[aria-label="Complete Stage 1/2 for Morning Run"]').trigger('click');
    first.unmount();
    expect(hunterStore.state.totalXp).toBe(25);

    const second = mountCard(habit, { completionCount: 1, periodTarget: 2 });
    await second.get('button[aria-label="Complete Stage 2/2 for Morning Run"]').trigger('click');
    second.unmount();
    expect(habitsStore.completions).toHaveLength(2);
    expect(habitsStore.completions[1]).toMatchObject({ xpGained: 37, chainStage: 2, chainBonus: 12 });
    expect(hunterStore.state.totalXp).toBe(62);
    expect(habitsStore.habits[0].currentStreak).toBe(1);

    // Full chain (2/2): Complete is gone, badge shows completion, Undo remains.
    const done = mountCard(habitsStore.habits[0], {
      completedToday: true,
      completionCount: 2,
      periodTarget: 2,
      streak: 1,
    });
    expect(done.get('[data-testid="chain-badge"]').text()).toContain('2/2 stages • Chain complete');
    expect(done.find('button[aria-label^="Complete Stage"]').exists()).toBe(false);
    const undo = done.get('button[aria-label="Undo last stage for Morning Run"]');
    await undo.trigger('click');

    // Undoing the final stage reverses normal XP + the 12 XP full-chain bonus and keeps stage 1.
    expect(habitsStore.completions).toHaveLength(1);
    expect(habitsStore.completions[0]).toMatchObject({ chainStage: 1, xpGained: 25 });
    expect(hunterStore.state.totalXp).toBe(25);
    expect(habitsStore.habits[0].currentStreak).toBe(0);
    done.unmount();
  });

  it('locks a chain quest on MWF rest days with Rest Day taking precedence', async () => {
    const habit = createHabit({ frequency: 'MWF', chainLength: 2 });
    const habitsStore = useHabitsStore();
    const wrapper = mountCard(habit, {
      restDay: true,
      restDayMessage: 'Rest day • Next: Wed',
      completionCount: 0,
      periodTarget: 2,
      streak: 1,
    });

    expect(wrapper.text()).toContain('Rest day • Next: Wed');
    expect(wrapper.get('[data-testid="chain-badge"]').text()).toContain('0/2 stages • Next: Stage 1/2');
    expect(wrapper.find('button[aria-label^="Complete Stage"]').exists()).toBe(false);
    const locked = wrapper.get('button[aria-label^="Morning Run is locked on a rest day"]');
    expect(locked.attributes('disabled')).toBeDefined();
    expect(locked.text()).toContain('Rest Day');
    await locked.trigger('click');
    expect(habitsStore.completions).toHaveLength(0);
  });

  it('never blocks any chain stage when the deadline has passed', async () => {
    const habit = createHabit({ frequency: 'Daily', chainLength: 2, deadline: BASE - 60 * 60 * 1000 });
    const habitsStore = useHabitsStore();
    const wrapper = mountCard(habit, { completionCount: 0, periodTarget: 2, xpReward: 27 });

    expect(wrapper.get('[data-testid="deadline-badge"]').text()).toContain('Overdue by 1h 0m');
    const first = wrapper.get('button[aria-label="Complete Stage 1/2 for Morning Run"]');
    expect(first.attributes('disabled')).toBeUndefined();
    await first.trigger('click');
    wrapper.unmount();

    const next = mountCard(habit, { completionCount: 1, periodTarget: 2 });
    const second = next.get('button[aria-label="Complete Stage 2/2 for Morning Run"]');
    expect(second.attributes('disabled')).toBeUndefined();
    await second.trigger('click');
    expect(habitsStore.completions).toHaveLength(2);
    expect(habitsStore.completions[1]).toMatchObject({ xpGained: 37, chainBonus: 12 });
  });

  it('shows a deadline countdown and never blocks completion after the deadline passes', async () => {
    const deadline = BASE + 2 * 60 * 60 * 1000;
    const habit = createHabit({ deadline });
    const habitsStore = useHabitsStore();
    const wrapper = mountCard(habit);

    const badge = wrapper.get('[data-testid="deadline-badge"]');
    expect(badge.text()).toContain('2h 0m left');
    expect(badge.classes()).toContain('text-hunter-gold');

    // Three hours later the deadline is an hour overdue.
    vi.setSystemTime(BASE + 3 * 60 * 60 * 1000);
    refreshClock();
    await nextTick();
    expect(badge.text()).toContain('Overdue by 1h 0m');
    expect(badge.classes()).toContain('text-hunter-red');

    const button = wrapper.get('button[aria-label="Complete Morning Run"]');
    expect(button.attributes('disabled')).toBeUndefined();
    await button.trigger('click');
    expect(habitsStore.completions).toHaveLength(1);
  });
});
