// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import HabitForm from '../HabitForm.vue';
import type { Habit } from '../../../types';
import { parseDeadlineInput, toDeadlineInputValue } from '../../../utils/deadline';

function chainGroup(wrapper: ReturnType<typeof mountForm>) {
  return wrapper.find('[role="group"][aria-label="Chain length"]');
}

function chainButton(wrapper: ReturnType<typeof mountForm>, label: string) {
  return chainGroup(wrapper)
    .findAll('button')
    .find((button) => button.text().includes(label))!;
}

const mounted: { unmount: () => void }[] = [];

function mountForm(props: Record<string, unknown> = {}) {
  const wrapper = mount(HabitForm, {
    props: { isOpen: true, modelValue: null, ...props },
    attachTo: document.body,
  });
  mounted.push(wrapper);
  return wrapper;
}

afterEach(() => {
  while (mounted.length > 0) mounted.pop()?.unmount();
});

describe('HabitForm', () => {
  it('offers all five repeat schedules and submits the selected schedule with a deadline', async () => {
    const wrapper = mountForm();

    const radios = wrapper.findAll('input[type="radio"]');
    expect(radios.map((radio) => (radio.element as HTMLInputElement).value)).toEqual([
      'Daily',
      'MWF',
      'TTHS',
      'Weekly',
      'BiMonthly',
    ]);
    expect(wrapper.text()).toContain('Mon / Wed / Fri');
    expect(wrapper.text()).toContain('Tue / Thu / Sat');
    expect(wrapper.text()).toContain('Twice a month');

    await wrapper.get('input[placeholder="Enter quest name..."]').setValue('Evening Run');
    await wrapper.get('input[value="TTHS"]').setValue(true);
    await wrapper.get('#quest-deadline').setValue('2026-06-20T18:30');
    await wrapper.get('form').trigger('submit.prevent');

    const submitted = wrapper.emitted('submit');
    expect(submitted).toHaveLength(1);
    expect(submitted![0][0]).toMatchObject({
      name: 'Evening Run',
      description: '',
      difficulty: 'Normal',
      frequency: 'TTHS',
      stat: 'STR',
      deadline: parseDeadlineInput('2026-06-20T18:30'),
    });
    expect(wrapper.emitted('update:isOpen')).toEqual([[false]]);
  });

  it('offers Off, 2 stages and 3 stages chains on supported schedules and submits the choice', async () => {
    const wrapper = mountForm();

    expect(chainGroup(wrapper).exists()).toBe(true);
    expect(chainButton(wrapper, 'Off').exists()).toBe(true);
    expect(chainButton(wrapper, '2 stages').exists()).toBe(true);
    expect(chainButton(wrapper, '3 stages').exists()).toBe(true);
    expect(wrapper.get('[data-testid="chain-preview"]').text()).not.toContain('Stage 3');

    await wrapper.get('input[placeholder="Enter quest name..."]').setValue('Deep Work');
    await wrapper.get('input[value="TTHS"]').setValue(true);
    await chainButton(wrapper, '3 stages').trigger('click');

    expect(chainButton(wrapper, '3 stages').attributes('aria-pressed')).toBe('true');
    expect(chainButton(wrapper, 'Off').attributes('aria-pressed')).toBe('false');
    expect(wrapper.get('[data-testid="chain-preview"]').text()).toContain('Stage 1 → Stage 2 → Stage 3');
    expect(wrapper.get('[data-testid="chain-preview"]').text()).toContain('+50%');
    expect(chainGroup(wrapper).findAll('button').every((b) => b.classes().includes('min-h-[52px]'))).toBe(true);

    await wrapper.get('form').trigger('submit.prevent');
    expect(wrapper.emitted('submit')![0][0]).toMatchObject({
      name: 'Deep Work',
      frequency: 'TTHS',
      chainLength: 3,
    });
  });

  it('shows the chain option only for Daily, MWF and TTHS and clears it on unsupported frequencies', async () => {
    const wrapper = mountForm();

    await wrapper.get('input[placeholder="Enter quest name..."]').setValue('Reading');
    await chainButton(wrapper, '2 stages').trigger('click');
    expect(wrapper.get('[data-testid="chain-preview"]').text()).toContain('Stage 1 → Stage 2');

    for (const supported of ['MWF', 'TTHS', 'Daily']) {
      await wrapper.get(`input[value="${supported}"]`).setValue(true);
      await nextTick();
      expect(chainGroup(wrapper).exists()).toBe(true);
    }

    await chainButton(wrapper, '3 stages').trigger('click');
    await wrapper.get('input[value="Weekly"]').setValue(true);
    await nextTick();
    expect(chainGroup(wrapper).exists()).toBe(false);

    // Switching back does not restore the cleared chain.
    await wrapper.get('input[value="Daily"]').setValue(true);
    await nextTick();
    expect(chainGroup(wrapper).exists()).toBe(true);
    expect(chainButton(wrapper, 'Off').attributes('aria-pressed')).toBe('true');
    expect(wrapper.get('[data-testid="chain-preview"]').text()).not.toContain('Stage 3');

    await wrapper.get('input[value="BiMonthly"]').setValue(true);
    await nextTick();
    expect(chainGroup(wrapper).exists()).toBe(false);

    await wrapper.get('form').trigger('submit.prevent');
    expect(wrapper.emitted('submit')![0][0]).toMatchObject({
      name: 'Reading',
      frequency: 'BiMonthly',
      chainLength: null,
    });
  });

  it('loads a saved chain when editing and clears it when switching to an unsupported frequency', async () => {
    const habit: Habit = {
      id: 'habit-chain',
      name: 'Study Sprint',
      description: '',
      difficulty: 'Normal',
      frequency: 'Daily',
      stat: 'INT',
      deadline: null,
      chainLength: 3,
      xpReward: 25,
      createdAt: 1,
      updatedAt: 1,
      isActive: true,
      currentStreak: 0,
      longestStreak: 0,
      lastCompletedAt: null,
      completions: [],
    };
    const wrapper = mountForm({ modelValue: habit });

    expect(chainButton(wrapper, '3 stages').attributes('aria-pressed')).toBe('true');
    expect(wrapper.get('[data-testid="chain-preview"]').text()).toContain('Stage 1 → Stage 2 → Stage 3');

    await wrapper.get('input[value="BiMonthly"]').setValue(true);
    await nextTick();
    expect(chainGroup(wrapper).exists()).toBe(false);

    await wrapper.get('form').trigger('submit.prevent');
    expect(wrapper.emitted('submit')![0][0]).toMatchObject({
      name: 'Study Sprint',
      frequency: 'BiMonthly',
      chainLength: null,
    });
  });

  it('creates a quest without a deadline by default', async () => {
    const wrapper = mountForm();
    await wrapper.get('input[placeholder="Enter quest name..."]').setValue('Daily Walk');
    await wrapper.get('input[value="BiMonthly"]').setValue(true);
    await wrapper.get('form').trigger('submit.prevent');

    expect(wrapper.emitted('submit')![0][0]).toMatchObject({
      name: 'Daily Walk',
      frequency: 'BiMonthly',
      deadline: null,
    });
  });

  it('populates schedule and deadline when editing and can clear the deadline', async () => {
    const deadline = new Date(2026, 5, 20, 18, 30).getTime();
    const habit: Habit = {
      id: 'habit-1',
      name: 'Deep Clean',
      description: 'Clean one room thoroughly',
      difficulty: 'Hard',
      frequency: 'BiMonthly',
      stat: 'AGI',
      deadline,
      xpReward: 50,
      createdAt: 1,
      updatedAt: 1,
      isActive: true,
      currentStreak: 0,
      longestStreak: 0,
      lastCompletedAt: null,
      completions: [],
    };
    const wrapper = mountForm({ modelValue: habit });

    expect((wrapper.get('input[value="BiMonthly"]').element as HTMLInputElement).checked).toBe(true);
    const deadlineInput = wrapper.get('#quest-deadline');
    expect((deadlineInput.element as HTMLInputElement).value).toBe(toDeadlineInputValue(deadline));

    await wrapper.get('button[aria-label="Clear deadline"]').trigger('click');
    expect((deadlineInput.element as HTMLInputElement).value).toBe('');

    await wrapper.get('form').trigger('submit.prevent');
    expect(wrapper.emitted('submit')![0][0]).toMatchObject({
      name: 'Deep Clean',
      description: 'Clean one room thoroughly',
      difficulty: 'Hard',
      frequency: 'BiMonthly',
      stat: 'AGI',
      deadline: null,
    });
  });

  it('applies new schedule templates and resets the deadline', async () => {
    const wrapper = mountForm();
    await wrapper.get('#quest-deadline').setValue('2026-06-20T18:30');

    const browse = wrapper.findAll('button').find((button) => button.text().includes('Browse Templates'));
    await browse!.trigger('click');
    const template = wrapper
      .findAll('button')
      .find((button) => button.attributes('aria-label')?.startsWith('Use template: Strength Training 3x/week'));
    expect(template).toBeDefined();
    await template!.trigger('click');

    expect((wrapper.get('input[placeholder="Enter quest name..."]').element as HTMLInputElement).value).toBe(
      'Strength Training 3x/week',
    );
    expect((wrapper.get('input[value="MWF"]').element as HTMLInputElement).checked).toBe(true);
    expect((wrapper.get('#quest-deadline').element as HTMLInputElement).value).toBe('');
    expect(chainGroup(wrapper).exists()).toBe(true);
    expect(chainButton(wrapper, 'Off').attributes('aria-pressed')).toBe('true');
  });

  it('prefills a new quest from a bonus offer and keeps the values when reopened', async () => {
    const deadline = new Date(2026, 5, 20, 18, 30).getTime();
    const prefill = {
      name: 'Deep Study Block',
      description: 'Study in two focused blocks',
      difficulty: 'Hard' as const,
      frequency: 'Daily' as const,
      stat: 'INT' as const,
      deadline,
      chainLength: 2 as const,
    };
    const wrapper = mountForm({ isOpen: false, prefill });
    await wrapper.setProps({ isOpen: true });

    expect(wrapper.get('#habit-form-title').text()).toBe('Accept Bonus Quest');
    expect((wrapper.get('input[placeholder="Enter quest name..."]').element as HTMLInputElement).value).toBe(
      'Deep Study Block',
    );
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe(
      'Study in two focused blocks',
    );
    expect((wrapper.get('input[value="Daily"]').element as HTMLInputElement).checked).toBe(true);
    expect((wrapper.get('#quest-deadline').element as HTMLInputElement).value).toBe(
      toDeadlineInputValue(deadline),
    );
    expect(chainButton(wrapper, '2 stages').attributes('aria-pressed')).toBe('true');
    expect(wrapper.get('[data-testid="chain-preview"]').text()).toContain('Stage 1 → Stage 2');

    // The hunter can adjust the offered quest before saving it.
    await wrapper.get('input[value="MWF"]').setValue(true);
    await wrapper.get('#quest-deadline').setValue('');
    await wrapper.get('form').trigger('submit.prevent');

    expect(wrapper.emitted('submit')![0][0]).toEqual({
      name: 'Deep Study Block',
      description: 'Study in two focused blocks',
      difficulty: 'Hard',
      frequency: 'MWF',
      stat: 'INT',
      deadline: null,
      chainLength: 2,
    });

    // Reopening without the prefill cleared applies the offer again, not an empty form.
    await wrapper.setProps({ isOpen: false });
    await wrapper.setProps({ isOpen: true });
    expect((wrapper.get('input[placeholder="Enter quest name..."]').element as HTMLInputElement).value).toBe(
      'Deep Study Block',
    );
    expect((wrapper.get('input[value="Daily"]').element as HTMLInputElement).checked).toBe(true);
  });

  it('clears an unsupported chain suggestion when the prefilled quest switches cadence', async () => {
    const wrapper = mountForm({
      prefill: {
        name: 'Chain Offer',
        difficulty: 'Normal',
        frequency: 'TTHS',
        stat: 'AGI',
        chainLength: 3,
      },
    });

    expect(chainButton(wrapper, '3 stages').attributes('aria-pressed')).toBe('true');
    await wrapper.get('input[value="BiMonthly"]').setValue(true);
    expect(chainGroup(wrapper).exists()).toBe(false);

    await wrapper.get('form').trigger('submit.prevent');
    expect(wrapper.emitted('submit')![0][0]).toMatchObject({
      name: 'Chain Offer',
      frequency: 'BiMonthly',
      stat: 'AGI',
      chainLength: null,
    });
  });
});
