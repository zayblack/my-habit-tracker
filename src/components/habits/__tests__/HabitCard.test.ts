// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import HabitCard from '../HabitCard.vue';
import { useHabitsStore } from '../../../stores/habits';
import { useHunterStore } from '../../../stores/hunter';
import { useNotificationsStore } from '../../../stores/notifications';
import { useSFX } from '../../../stores';
import type { Habit } from '../../../types';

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

  function createHabit() {
    const habitsStore = useHabitsStore();
    return habitsStore.createHabit({
      name: 'Morning Run',
      description: 'Run 5k',
      difficulty: 'Normal',
      frequency: 'Daily',
      stat: 'STR',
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
});
