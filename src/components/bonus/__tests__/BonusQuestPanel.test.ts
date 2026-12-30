// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import BonusQuestPanel from '../BonusQuestPanel.vue';
import { useBonusQuestsStore } from '../../../stores/bonusQuests';
import { useHabitsStore } from '../../../stores/habits';
import { useHunterStore } from '../../../stores/hunter';
import { refreshClock } from '../../../composables/useClock';

const mounted: { unmount: () => void }[] = [];

function mountPanel() {
  const wrapper = mount(BonusQuestPanel, { attachTo: document.body });
  mounted.push(wrapper);
  return wrapper;
}

function focusButton(wrapper: ReturnType<typeof mountPanel>, label: string) {
  const button = wrapper
    .get('[data-testid="focus-categories"]')
    .findAll('button')
    .find((candidate) => candidate.attributes('aria-label') === label);
  if (!button) throw new Error(`Missing focus button ${label}`);
  return button;
}

function goToDay(day: number): void {
  vi.setSystemTime(new Date(2026, 5, day, 12, 0, 0));
  refreshClock();
}

describe('BonusQuestPanel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    goToDay(15);
    setActivePinia(createPinia());
  });

  afterEach(() => {
    while (mounted.length > 0) mounted.pop()?.unmount();
    vi.useRealTimers();
  });

  it('shows accessible focus toggles and unlocks starter offers for selected categories', async () => {
    const wrapper = mountPanel();
    const store = useBonusQuestsStore();

    expect(wrapper.get('h2').text()).toBe('Bonus Quests');
    expect(wrapper.get('[data-testid="bonus-empty-focus"]').text()).toContain(
      'Pick at least one focus category',
    );

    const group = wrapper.get('[data-testid="focus-categories"]');
    expect(group.attributes('role')).toBe('group');
    expect(group.attributes('aria-label')).toBe('Focus categories');
    const buttons = group.findAll('button');
    expect(buttons.map((button) => button.attributes('aria-label'))).toEqual([
      'Strength',
      'Agility',
      'Intelligence',
      'Vitality',
      'Sense',
    ]);
    expect(buttons.every((button) => button.attributes('aria-pressed') === 'false')).toBe(true);
    expect(buttons.every((button) => button.classes().includes('min-h-[52px]'))).toBe(true);

    await focusButton(wrapper, 'Intelligence').trigger('click');

    expect(store.focusStats).toEqual(['INT']);
    expect(focusButton(wrapper, 'Intelligence').attributes('aria-pressed')).toBe('true');
    expect(focusButton(wrapper, 'Strength').attributes('aria-pressed')).toBe('false');
    expect(wrapper.find('[data-testid="bonus-empty-focus"]').exists()).toBe(false);
    const offers = wrapper.findAll('[data-testid^="bonus-offer-"]');
    expect(offers).toHaveLength(1);
    const offer = wrapper.get('[data-testid="bonus-offer-bonus-int-read-chapter"]');
    expect(offer.text()).toContain('Read One Chapter');
    expect(offer.text()).toContain('Intelligence');
    expect(offer.text()).toContain('Unlocked by: Focus on Intelligence');
    expect(wrapper.text()).toContain('1 available');
    expect(offer.get('button[aria-label="Accept Read One Chapter"]').classes()).toContain('min-h-[48px]');
    expect(offer.get('button[aria-label="Dismiss Read One Chapter"]').classes()).toContain('min-h-[48px]');
  });

  it('explains unlocked requirements and suggested chain metadata', async () => {
    const wrapper = mountPanel();
    const store = useBonusQuestsStore();
    const habitsStore = useHabitsStore();
    const hunterStore = useHunterStore();
    const habit = habitsStore.createHabit({
      name: 'Study Session',
      description: '',
      difficulty: 'Normal',
      frequency: 'Daily',
      stat: 'INT',
      deadline: null,
      chainLength: null,
    });
    for (let day = 11; day <= 15; day++) {
      goToDay(day);
      habitsStore.completeHabit(habit.id);
    }
    hunterStore.state.level = 3;
    hunterStore.state.stats.INT = 12;

    store.toggleFocus('INT');
    await nextTick();

    const offer = wrapper.get('[data-testid="bonus-offer-bonus-int-deep-study"]');
    expect(offer.text()).toContain('2-STAGE CHAIN');
    expect(offer.text()).toContain('Level 3+');
    expect(offer.text()).toContain('Intelligence 12+');
    expect(offer.text()).toContain('5 Intelligence completions in 30 days');
    expect(offer.text()).toContain('2+ current streak in Intelligence');
  });

  it('emits accept without consuming the offer and removes dismissed offers', async () => {
    const wrapper = mountPanel();
    const store = useBonusQuestsStore();
    store.toggleFocus('STR');
    await nextTick();

    await wrapper.get('button[aria-label="Accept Bodyweight Foundation"]').trigger('click');
    const emitted = wrapper.emitted('accept');
    expect(emitted).toHaveLength(1);
    expect(emitted![0][0]).toMatchObject({
      id: 'bonus-str-bodyweight-foundation',
      stat: 'STR',
      frequency: 'Daily',
    });
    // The panel only emits; the parent decides when to consume the offer.
    expect(store.acceptedTemplateIds).toEqual([]);
    expect(wrapper.find('[data-testid="bonus-offer-bonus-str-bodyweight-foundation"]').exists()).toBe(true);

    await wrapper.get('button[aria-label="Dismiss Bodyweight Foundation"]').trigger('click');
    expect(store.dismissedTemplateIds).toEqual(['bonus-str-bodyweight-foundation']);
    expect(wrapper.find('[data-testid="bonus-offer-bonus-str-bodyweight-foundation"]').exists()).toBe(false);
    expect(wrapper.get('[data-testid="bonus-empty"]').text()).toContain('No bonus quests unlocked yet');
    expect(wrapper.get('[data-testid="bonus-empty"]').text()).toContain('Strength');
  });
});
