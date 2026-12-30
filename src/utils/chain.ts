import type { ChainLength, Habit, QuestFrequency } from '../types';
import { formatDayKey } from './dates';
import { getQuestStreak } from './schedule';
import type { QuestStreak } from './schedule';

/** Sequential chain quests are available on scheduled-day cadences only. */
export const CHAIN_LENGTHS: readonly ChainLength[] = [2, 3];

/** One-time bonus for finishing every stage of a chain, as a fraction of base quest XP. */
export const FULL_CHAIN_BONUS_RATE = 0.5;

export interface ChainOption {
  value: ChainLength | null;
  label: string;
  hint: string;
}

export const CHAIN_OPTIONS: readonly ChainOption[] = [
  { value: null, label: 'Off', hint: 'Single completion' },
  { value: 2, label: '2 stages', hint: 'Stage 1 → Stage 2' },
  { value: 3, label: '3 stages', hint: 'Stage 1 → Stage 2 → Stage 3' },
];

/** Sequential chains run per logical day for Daily, MWF and TTHS quests. */
export function isChainSupported(frequency: QuestFrequency): boolean {
  return frequency === 'Daily' || frequency === 'MWF' || frequency === 'TTHS';
}

/** Returns a supported chain length (2 or 3) or null when chains don't apply. */
export function normalizeChainLength(
  frequency: QuestFrequency,
  chainLength?: number | null,
): ChainLength | null {
  if (!isChainSupported(frequency)) return null;
  return chainLength === 2 || chainLength === 3 ? chainLength : null;
}

/** Effective chain length for a quest, ignoring values stored on unsupported cadences. */
export function getEffectiveChainLength(
  habit: Pick<Habit, 'frequency' | 'chainLength'>,
): ChainLength | null {
  return normalizeChainLength(habit.frequency, habit.chainLength);
}

/** One-time full-chain bonus: 50% of the quest's base XP (not streak- or shadow-scaled). */
export function getFullChainBonus(baseXp: number): number {
  return Math.floor(baseXp * FULL_CHAIN_BONUS_RATE);
}

/** Human-readable preview such as "Stage 1 → Stage 2 → Stage 3". */
export function getChainStagePreview(chainLength: ChainLength): string {
  return Array.from({ length: chainLength }, (_, index) => `Stage ${index + 1}`).join(' → ');
}

/**
 * Keeps one timestamp per logical day that reached the chain length, dropping partial days.
 * Feeding these dates into the cadence streak helpers makes chains count only full days.
 */
export function getFullChainDates(completionDates: number[], chainLength: number): number[] {
  if (chainLength < 2) return [...completionDates];

  const byDay = new Map<string, { count: number; sample: number }>();
  for (const ts of completionDates) {
    const key = formatDayKey(ts);
    const existing = byDay.get(key);
    if (existing) {
      existing.count++;
    } else {
      byDay.set(key, { count: 1, sample: ts });
    }
  }

  return [...byDay.values()].filter((entry) => entry.count >= chainLength).map((entry) => entry.sample);
}

/**
 * Chain streak: only days whose full chain was completed count as an occurrence.
 * Partial days neither extend nor (until the day ends) break the streak.
 */
export function getChainStreak(
  frequency: QuestFrequency,
  completionDates: number[],
  chainLength: number,
  now: number | Date = Date.now(),
): QuestStreak {
  return getQuestStreak(frequency, getFullChainDates(completionDates, chainLength), now);
}
