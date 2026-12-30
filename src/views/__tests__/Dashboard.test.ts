// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import Dashboard from '../Dashboard.vue';
import { useBonusQuestsStore } from '../../stores/bonusQuests';
import { useHabitsStore } from '../../stores/habits';
import { useNotificationsStore } from '../../stores/notifications';
import { useSFX } from '../../stores';

const mounted: { unmount: () => void }[] = [];

function mountDashboard() {
  const wrapper = mount(Dashboard, { attachTo: document.body });
  mounted.push(wrapper);
  return wrapper;
}

describe('Dashboard bonus quests', () => {
  let sfx: ReturnType<typeof useSFX>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0));
    setActivePinia(createPinia());
    sfx = useSFX();
    sfx.setConfig({ enabled: false });
  });

  afterEach(() => {
    while (mounted.length > 0) mounted.pop()?.unmount();
    sfx.setConfig({ enabled: true });
    vi.useRealTimers();
  });

  it('accepts a bonus offer through the prefilled quest form and creates a regular quest', async () => {
    const wrapper = mountDashboard();
    const bonusStore = useBonusQuestsStore();
    const habitsStore = useHabitsStore();
    const notificationsStore = useNotificationsStore();

    const focus = wrapper
      .get('[data-testid="focus-categories"]')
      .findAll('button')
      .find((button) => button.attributes('aria-label') === 'Intelligence')!;
    await focus.trigger('click');
    await wrapper.get('button[aria-label="Accept Read One Chapter"]').trigger('click');
    await nextTick();

    expect(wrapper.get('#habit-form-title').text()).toBe('Accept Bonus Quest');
    const nameInput = wrapper.get('input[placeholder="Enter quest name..."]');
    expect((nameInput.element as HTMLInputElement).value).toBe('Read One Chapter');

    // Adjust the offer before saving: new name plus a 2-stage chain.
    await nameInput.setValue('Read One Chapter Before Bed');
    const chainButtons = wrapper.get('[role="group"][aria-label="Chain length"]').findAll('button');
    await chainButtons.find((button) => button.text().includes('2 stages'))!.trigger('click');
    await wrapper.get('form').trigger('submit.prevent');
    await nextTick();

    expect(habitsStore.habits).toHaveLength(1);
    expect(habitsStore.habits[0]).toMatchObject({
      name: 'Read One Chapter Before Bed',
      description: 'Read one chapter of a nonfiction book and note the most useful idea.',
      difficulty: 'Easy',
      frequency: 'Daily',
      stat: 'INT',
      deadline: null,
      chainLength: 2,
    });
    expect(bonusStore.acceptedTemplateIds).toEqual(['bonus-int-read-chapter']);
    expect(bonusStore.notifiedTemplateIds).toEqual([]);
    expect(wrapper.find('[data-testid="bonus-offer-bonus-int-read-chapter"]').exists()).toBe(false);
    expect(wrapper.find('#habit-form-title').exists()).toBe(false);
    expect(notificationsStore.notifications[0]).toMatchObject({
      title: 'Bonus Quest Accepted',
      message: 'Read One Chapter Before Bed was added to your quests.',
    });
    expect(wrapper.text()).toContain('Read One Chapter Before Bed');
  });

  it('leaves the offer available when the prefilled form is cancelled', async () => {
    const wrapper = mountDashboard();
    const bonusStore = useBonusQuestsStore();
    const habitsStore = useHabitsStore();

    await wrapper
      .get('[data-testid="focus-categories"]')
      .findAll('button')
      .find((button) => button.attributes('aria-label') === 'Strength')!
      .trigger('click');
    await wrapper.get('button[aria-label="Accept Bodyweight Foundation"]').trigger('click');
    await nextTick();
    expect(wrapper.get('#habit-form-title').text()).toBe('Accept Bonus Quest');

    const cancel = wrapper.findAll('button').find((button) => button.text() === 'Cancel');
    await cancel!.trigger('click');
    await nextTick();

    expect(wrapper.find('#habit-form-title').exists()).toBe(false);
    expect(habitsStore.habits).toEqual([]);
    expect(bonusStore.acceptedTemplateIds).toEqual([]);
    expect(bonusStore.dismissedTemplateIds).toEqual([]);
    expect(wrapper.find('[data-testid="bonus-offer-bonus-str-bodyweight-foundation"]').exists()).toBe(true);
  });
});
