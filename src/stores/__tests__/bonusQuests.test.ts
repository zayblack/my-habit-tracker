import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useBonusQuestsStore } from '../bonusQuests';
import { useHabitsStore } from '../habits';
import { useHunterStore } from '../hunter';
import { refreshClock } from '../../composables/useClock';
import type { HabitInput } from '../../types';

const BASE = new Date(2026, 5, 15, 12, 0, 0).getTime();

function goToDay(day: number, hour = 12, minute = 0): void {
  vi.setSystemTime(new Date(2026, 5, day, hour, minute, 0, 0));
  refreshClock();
}

function setup() {
  setActivePinia(createPinia());
  return {
    bonus: useBonusQuestsStore(),
    habits: useHabitsStore(),
    hunter: useHunterStore(),
  };
}

function createHabit(habits: ReturnType<typeof useHabitsStore>, overrides: Partial<HabitInput> = {}) {
  return habits.createHabit({
    name: 'Study Session',
    description: '',
    difficulty: 'Normal',
    frequency: 'Daily',
    stat: 'INT',
    deadline: null,
    chainLength: null,
    ...overrides,
  });
}

describe('useBonusQuestsStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(BASE);
    refreshClock();
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts with no focus and offers starter quests only for selected categories', () => {
    const { bonus } = setup();

    expect(bonus.focusStats).toEqual([]);
    expect(bonus.eligibleOffers).toEqual([]);

    bonus.toggleFocus('INT');
    expect(bonus.isFocused('INT')).toBe(true);
    expect(bonus.eligibleOffers.map((offer) => offer.template.id)).toEqual([
      'bonus-int-read-chapter',
    ]);

    // Focus order is canonical regardless of click order.
    bonus.toggleFocus('STR');
    expect(bonus.focusStats).toEqual(['STR', 'INT']);
    expect(bonus.eligibleOffers.map((offer) => offer.template.id)).toEqual([
      'bonus-str-bodyweight-foundation',
      'bonus-int-read-chapter',
    ]);

    bonus.toggleFocus('INT');
    expect(bonus.focusStats).toEqual(['STR']);
    expect(bonus.eligibleOffers.map((offer) => offer.template.id)).toEqual([
      'bonus-str-bodyweight-foundation',
    ]);
  });

  it('unlocks offers from hunter progress and category activity, and relocks them after undo', () => {
    const { bonus, habits, hunter } = setup();
    createHabit(habits);

    for (let day = 11; day <= 15; day++) {
      goToDay(day);
      habits.completeHabit(habits.habits[0].id);
    }

    hunter.state.level = 3;
    hunter.state.stats.INT = 12;
    bonus.toggleFocus('INT');

    expect(bonus.eligibleOffers.map((offer) => offer.template.id)).toEqual([
      'bonus-int-read-chapter',
      'bonus-int-deep-study',
    ]);
    expect(bonus.eligibleOffers[1].reasons).toEqual([
      'Level 3+',
      'Intelligence 12+',
      '5 Intelligence completions in 30 days',
      '2+ current streak in Intelligence',
    ]);
    expect(bonus.eligibleOffers[1].template.suggestedChainLength).toBe(2);

    // Undo today's completion: only 4 completions remain in the 30-day window.
    expect(habits.uncompleteHabit(habits.habits[0].id)).toEqual({ xpLost: 35 });
    expect(bonus.eligibleOffers.map((offer) => offer.template.id)).toEqual([
      'bonus-int-read-chapter',
    ]);

    // Completing it again restores the offer.
    goToDay(15, 13);
    habits.completeHabit(habits.habits[0].id);
    expect(bonus.eligibleOffers.map((offer) => offer.template.id)).toEqual([
      'bonus-int-read-chapter',
      'bonus-int-deep-study',
    ]);
  });

  it('keeps an offer resolved once accepted or dismissed', () => {
    const { bonus } = setup();
    bonus.toggleFocus('INT');

    expect(bonus.acceptOffer('bonus-int-read-chapter')).toBe(true);
    expect(bonus.acceptOffer('bonus-int-read-chapter')).toBe(false);
    expect(bonus.dismissOffer('bonus-int-read-chapter')).toBe(false);
    expect(bonus.acceptedTemplateIds).toEqual(['bonus-int-read-chapter']);
    expect(bonus.eligibleOffers).toEqual([]);

    bonus.toggleFocus('INT');
    bonus.toggleFocus('INT');
    expect(bonus.eligibleOffers).toEqual([]);

    bonus.toggleFocus('STR');
    expect(bonus.dismissOffer('bonus-str-bodyweight-foundation')).toBe(true);
    expect(bonus.dismissOffer('bonus-str-bodyweight-foundation')).toBe(false);
    expect(bonus.acceptOffer('bonus-str-bodyweight-foundation')).toBe(false);
    expect(bonus.dismissedTemplateIds).toEqual(['bonus-str-bodyweight-foundation']);

    bonus.toggleFocus('STR');
    bonus.toggleFocus('STR');
    expect(bonus.eligibleOffers).toEqual([]);
  });

  it('claims each newly eligible offer for a one-time notification', () => {
    const { bonus } = setup();
    bonus.toggleFocus('INT');

    const first = bonus.claimNewOffers();
    expect(first.map((offer) => offer.template.id)).toEqual(['bonus-int-read-chapter']);
    expect(bonus.notifiedTemplateIds).toEqual(['bonus-int-read-chapter']);

    expect(bonus.claimNewOffers()).toEqual([]);

    bonus.toggleFocus('STR');
    const second = bonus.claimNewOffers();
    expect(second.map((offer) => offer.template.id)).toEqual([
      'bonus-str-bodyweight-foundation',
    ]);
    expect(bonus.notifiedTemplateIds).toEqual([
      'bonus-int-read-chapter',
      'bonus-str-bodyweight-foundation',
    ]);
    expect(bonus.claimNewOffers()).toEqual([]);
  });

  it('normalizes loaded state, returns defensive copies, and resets completely', async () => {
    const { bonus } = setup();

    await bonus.load({
      focusStats: ['SENSE', 'INT', 'INT'],
      acceptedTemplateIds: ['a', 'a', ''],
      dismissedTemplateIds: ['b', 'b'],
      notifiedTemplateIds: ['a', 'c', 'c'],
    });
    expect(bonus.focusStats).toEqual(['INT', 'SENSE']);
    expect(bonus.acceptedTemplateIds).toEqual(['a']);
    expect(bonus.dismissedTemplateIds).toEqual(['b']);
    expect(bonus.notifiedTemplateIds).toEqual(['a', 'c']);
    expect(bonus.isLoaded).toBe(true);

    const persisted = bonus.getPersistedState();
    expect(persisted).toEqual({
      focusStats: ['INT', 'SENSE'],
      acceptedTemplateIds: ['a'],
      dismissedTemplateIds: ['b'],
      notifiedTemplateIds: ['a', 'c'],
    });
    persisted.focusStats.push('STR');
    persisted.acceptedTemplateIds.push('z');
    expect(bonus.focusStats).toEqual(['INT', 'SENSE']);
    expect(bonus.acceptedTemplateIds).toEqual(['a']);

    bonus.resetBonusQuests();
    expect(bonus.focusStats).toEqual([]);
    expect(bonus.acceptedTemplateIds).toEqual([]);
    expect(bonus.dismissedTemplateIds).toEqual([]);
    expect(bonus.notifiedTemplateIds).toEqual([]);

    // Loading a missing legacy block also clears previous state.
    await bonus.load({ focusStats: ['VIT'], acceptedTemplateIds: [], dismissedTemplateIds: [], notifiedTemplateIds: [] });
    await bonus.load(undefined);
    expect(bonus.getPersistedState()).toEqual({
      focusStats: [],
      acceptedTemplateIds: [],
      dismissedTemplateIds: [],
      notifiedTemplateIds: [],
    });
  });
});
