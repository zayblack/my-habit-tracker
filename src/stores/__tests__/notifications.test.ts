import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useNotificationsStore } from '../notifications';
import { useAnimationStore } from '../animations';

const BASE = new Date(2026, 5, 15, 12, 0, 0).getTime();

function setup() {
  setActivePinia(createPinia());
  return useNotificationsStore();
}

describe('useNotificationsStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(BASE);
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows a notification with a unique id and prepends it to the list', () => {
    const store = setup();
    const first = store.show('system', 'First', 'Message one');
    const second = store.show('system', 'Second', 'Message two');

    expect(first.id).toMatch(/^notif-/);
    expect(second.id).not.toBe(first.id);
    expect(store.notifications.map((n) => n.title)).toEqual(['Second', 'First']);
    expect(store.notifications[1]).toMatchObject({
      type: 'quest_complete',
      title: 'First',
      message: 'Message one',
      timestamp: BASE,
      read: false,
    });
  });

  it('does not auto-remove notifications on a timer (dismissal belongs to Toast)', () => {
    const store = setup();
    store.show('system', 'Sticky', 'Stays until dismissed');

    vi.advanceTimersByTime(60_000);
    expect(store.notifications).toHaveLength(1);
    expect(store.notifications[0].title).toBe('Sticky');
  });

  it('caps the list at 50 notifications, dropping the oldest', () => {
    const store = setup();
    for (let i = 0; i < 55; i++) {
      store.show('system', `Title ${i}`, 'Message');
    }
    expect(store.notifications).toHaveLength(50);
    expect(store.notifications[0].title).toBe('Title 54');
    expect(store.notifications[49].title).toBe('Title 5');
  });

  it('provides typed helpers for each template', () => {
    const store = setup();
    store.questComplete('Morning Run', 27, 'STR');
    store.levelUp(4);
    store.rankUp('C');
    store.statUp('AGI', 12);
    store.shadowExtracted('Igris', 'A');
    store.skillUnlock('Iron Will');

    const [skill, shadow, stat, rank, level, quest] = store.notifications;
    expect(quest).toMatchObject({ title: 'Quest Complete', message: '+27 XP • STR increased' });
    expect(quest.data).toEqual({ habitName: 'Morning Run', xp: 27, stat: 'STR' });
    expect(level).toMatchObject({ title: 'Level Up!', message: 'You have reached Level 4' });
    expect(rank).toMatchObject({ title: 'Rank Up!', message: 'Hunter Rank: C' });
    expect(stat).toMatchObject({ title: 'Stat Increased', message: 'AGI is now 12' });
    expect(shadow).toMatchObject({
      title: 'Shadow Extracted',
      message: 'Igris has joined your Shadow Army (Rank: A)',
    });
    expect(skill).toMatchObject({ title: 'New Skill Unlocked', message: 'Iron Will' });
    expect(store.notifications).toHaveLength(6);
  });

  it('removes a single notification by id and ignores unknown ids', () => {
    const store = setup();
    const a = store.show('system', 'A', '');
    store.show('system', 'B', '');

    store.remove('missing');
    expect(store.notifications).toHaveLength(2);

    store.remove(a.id);
    expect(store.notifications.map((n) => n.title)).toEqual(['B']);
  });

  it('marks a notification as read', () => {
    const store = setup();
    const note = store.show('system', 'Read me', '');
    expect(note.read).toBe(false);

    store.markRead(note.id);
    expect(store.notifications[0].read).toBe(true);

    expect(() => store.markRead('missing')).not.toThrow();
  });

  it('clears all notifications', () => {
    const store = setup();
    store.show('system', 'A', '');
    store.show('system', 'B', '');
    store.clearAll();
    expect(store.notifications).toEqual([]);
  });
});

describe('useAnimationStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('starts with a hidden level-up animation', () => {
    const store = useAnimationStore();
    expect(store.levelUpAnim).toMatchObject({ show: false, level: 1, type: 'level' });
  });

  it('triggers a level-up animation with level, stat points and optional new rank', () => {
    const store = useAnimationStore();
    store.triggerLevelUp(3, 2);
    expect(store.levelUpAnim).toEqual({
      show: true,
      level: 3,
      rank: undefined,
      statPoints: 2,
      type: 'level',
    });

    store.dismissLevelUp();
    expect(store.levelUpAnim.show).toBe(false);
    expect(store.levelUpAnim.level).toBe(3);

    store.triggerLevelUp(5, 4, 'D');
    expect(store.levelUpAnim).toEqual({
      show: true,
      level: 5,
      rank: 'D',
      statPoints: 4,
      type: 'rank',
    });

    store.triggerLevelUp(6);
    expect(store.levelUpAnim.statPoints).toBe(0);
    expect(store.levelUpAnim.type).toBe('level');
  });
});
