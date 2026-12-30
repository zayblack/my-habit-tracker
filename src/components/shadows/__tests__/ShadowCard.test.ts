// @vitest-environment happy-dom
import { nextTick } from 'vue';
import { beforeEach, describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import ShadowCard from '../ShadowCard.vue';
import { SHADOW_MAX_LEVEL, useShadowsStore } from '../../../stores/shadows';
import { useHunterStore } from '../../../stores/hunter';
import type { Shadow } from '../../../types';

function makeShadow(overrides: Partial<Shadow> = {}): Shadow {
  return {
    id: 'shadow-1',
    habitId: 'habit-1',
    habitName: 'Morning Run',
    stat: 'STR',
    level: 2,
    totalCompletions: 14,
    extractedAt: new Date(2026, 5, 1, 12, 0, 0).getTime(),
    rank: 'E',
    ...overrides,
  };
}

async function setup(shadow: Shadow, statPoints: number) {
  setActivePinia(createPinia());
  const shadowsStore = useShadowsStore();
  const hunterStore = useHunterStore();
  await shadowsStore.load([shadow]);
  hunterStore.state.statPoints = statPoints;
  return { shadowsStore, hunterStore };
}

describe('ShadowCard', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('displays the stat XP bonus granted by the shadow', async () => {
    const shadow = makeShadow({ level: 4 }); // +8%
    await setup(shadow, 0);
    const wrapper = mount(ShadowCard, { props: { shadow } });

    expect(wrapper.text()).toContain('+8% STR XP');
    expect(wrapper.text()).toContain('LV. 4');
  });

  it('disables Strengthen with an explanation when the hunter has no stat points', async () => {
    const shadow = makeShadow();
    const { shadowsStore } = await setup(shadow, 0);
    const wrapper = mount(ShadowCard, { props: { shadow } });

    const button = wrapper.get('button[aria-label^="Strengthen Morning Run"]');
    expect(button.attributes('disabled')).toBeDefined();
    expect(button.text()).toContain('Strengthen (1 SP)');
    expect(button.attributes('title')).toMatch(/Requires 1 unallocated stat point/);

    await button.trigger('click');
    expect(shadowsStore.shadows[0].level).toBe(2);
  });

  it('spends a stat point to strengthen the shadow by one level', async () => {
    const shadow = makeShadow();
    const { shadowsStore, hunterStore } = await setup(shadow, 2);
    const wrapper = mount(ShadowCard, { props: { shadow } });

    const button = wrapper.get('button[aria-label^="Strengthen Morning Run"]');
    expect(button.attributes('disabled')).toBeUndefined();

    await button.trigger('click');
    expect(shadowsStore.shadows[0].level).toBe(3);
    expect(hunterStore.state.statPoints).toBe(1);
  });

  it('shows max-level state and disables Strengthen at the level cap', async () => {
    const shadow = makeShadow({ level: SHADOW_MAX_LEVEL });
    const { shadowsStore } = await setup(shadow, 5);
    const wrapper = mount(ShadowCard, { props: { shadow } });

    const button = wrapper.get('button[aria-label^="Strengthen Morning Run"]');
    expect(button.attributes('disabled')).toBeDefined();
    expect(button.text()).toContain(`Max LV. ${SHADOW_MAX_LEVEL}`);
    expect(wrapper.text()).toContain('+20% STR XP');

    await button.trigger('click');
    expect(shadowsStore.shadows[0].level).toBe(SHADOW_MAX_LEVEL);
  });

  it('asks for confirmation before releasing a shadow and records the opt-out', async () => {
    const shadow = makeShadow();
    const { shadowsStore } = await setup(shadow, 0);
    const wrapper = mount(ShadowCard, {
      props: { shadow },
      attachTo: document.body,
    });

    await wrapper.get('button[aria-label="Release Morning Run"]').trigger('click');
    // Confirmation dialog should be open; the shadow is not released yet
    expect(shadowsStore.shadows).toHaveLength(1);
    expect(document.body.textContent).toContain('Release Shadow');

    // Confirm the release in the teleported dialog
    const dialog = document.body.querySelector('[role="alertdialog"]');
    expect(dialog).not.toBeNull();
    const confirmButton = [...dialog!.querySelectorAll('button')].find(
      (btn) => btn.textContent?.trim() === 'Release',
    );
    expect(confirmButton).toBeDefined();
    confirmButton!.click();
    await nextTick();

    expect(shadowsStore.shadows).toEqual([]);
    expect(shadowsStore.dismissedHabitIds).toEqual(['habit-1']);
    wrapper.unmount();
  });
});
