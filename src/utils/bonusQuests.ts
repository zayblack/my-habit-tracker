import type {
  Habit,
  HabitCompletion,
  HunterState,
  StatType,
} from '../types';
import { RANK_ORDER, STAT_LABELS } from '../types';
import type { BonusQuestTemplate } from '../data/bonusQuests';
import { BONUS_QUEST_TEMPLATES } from '../data/bonusQuests';
import { getChainStreak, getEffectiveChainLength } from './chain';
import { addDays, startOfDay } from './dates';
import { getQuestStreak } from './schedule';

/** Rolling category-activity window, in logical days including today. */
export const ACTIVITY_WINDOW_DAYS = 30;

export interface CategoryActivity {
  stat: StatType;
  /** Completions in this stat inside the rolling window (each chain stage counts). */
  completions30d: number;
  /** Best live current streak among active quests in this stat. */
  bestStreak: number;
}

export type BonusRequirementKey = keyof BonusQuestTemplate['requirements'];

export interface BonusRequirementStatus {
  key: BonusRequirementKey;
  label: string;
  current: number;
  target: number;
  met: boolean;
}

export interface BonusQuestContext {
  hunter: Pick<HunterState, 'level' | 'rank' | 'stats'>;
  habits: Habit[];
  completions: HabitCompletion[];
  now?: number | Date;
}

export interface BonusOfferContext extends BonusQuestContext {
  templates?: readonly BonusQuestTemplate[];
  focusStats: readonly StatType[];
  acceptedTemplateIds?: readonly string[];
  dismissedTemplateIds?: readonly string[];
}

export interface BonusOffer {
  template: BonusQuestTemplate;
  activity: CategoryActivity;
  /** Human-readable labels for each met requirement; empty for focus-only starter offers. */
  reasons: string[];
}

function toMs(value: number | Date): number {
  return value instanceof Date ? value.getTime() : value;
}

/** Logical-day start of the rolling activity window containing `now`. */
export function getActivityWindowStart(now: number | Date = Date.now()): number {
  return addDays(startOfDay(new Date(toMs(now))), -(ACTIVITY_WINDOW_DAYS - 1)).getTime();
}

/** Category completions in the last 30 logical days plus the best live streak in that stat. */
export function getCategoryActivity(
  stat: StatType,
  habits: Habit[],
  completions: HabitCompletion[],
  now: number | Date = Date.now(),
): CategoryActivity {
  const nowMs = toMs(now);
  const windowStart = getActivityWindowStart(nowMs);
  const habitById = new Map(habits.map((habit) => [habit.id, habit]));
  const datesByHabit = new Map<string, number[]>();

  let completions30d = 0;
  for (const completion of completions) {
    if (completion.completedAt > nowMs) continue;
    const habit = habitById.get(completion.habitId);
    // Prefer the live quest's stat; deleted quests fall back to the completion snapshot.
    const completionStat = habit?.stat ?? completion.stat;

    if (
      completion.completedAt >= windowStart &&
      completionStat === stat
    ) {
      completions30d++;
    }

    // Only active quests in this category need their dates grouped for the live streak.
    if (habit && habit.isActive && habit.stat === stat) {
      const dates = datesByHabit.get(habit.id);
      if (dates) dates.push(completion.completedAt);
      else datesByHabit.set(habit.id, [completion.completedAt]);
    }
  }

  let bestStreak = 0;
  for (const habit of habits) {
    if (!habit.isActive || habit.stat !== stat) continue;
    const dates = datesByHabit.get(habit.id) ?? [];
    const chainSize = getEffectiveChainLength(habit);
    const current = chainSize
      ? getChainStreak(habit.frequency, dates, chainSize, nowMs).current
      : getQuestStreak(habit.frequency, dates, nowMs).current;
    bestStreak = Math.max(bestStreak, current);
  }

  return { stat, completions30d, bestStreak };
}

/** Evaluates every configured requirement for a template. All checks must pass (logical AND). */
export function evaluateBonusRequirements(
  template: BonusQuestTemplate,
  context: BonusQuestContext,
  activity: CategoryActivity = getCategoryActivity(
    template.stat,
    context.habits,
    context.completions,
    context.now,
  ),
): BonusRequirementStatus[] {
  const { requirements } = template;
  const statLabel = STAT_LABELS[template.stat];
  const checks: BonusRequirementStatus[] = [];

  if (requirements.minLevel !== undefined) {
    checks.push({
      key: 'minLevel',
      label: `Level ${requirements.minLevel}+`,
      current: context.hunter.level,
      target: requirements.minLevel,
      met: context.hunter.level >= requirements.minLevel,
    });
  }

  if (requirements.minRank !== undefined) {
    const targetIndex = RANK_ORDER.indexOf(requirements.minRank);
    const currentIndex = RANK_ORDER.indexOf(context.hunter.rank);
    checks.push({
      key: 'minRank',
      label: `Rank ${requirements.minRank}+`,
      current: currentIndex,
      target: targetIndex,
      met: currentIndex >= targetIndex,
    });
  }

  if (requirements.minStat !== undefined) {
    checks.push({
      key: 'minStat',
      label: `${statLabel} ${requirements.minStat}+`,
      current: context.hunter.stats[template.stat],
      target: requirements.minStat,
      met: context.hunter.stats[template.stat] >= requirements.minStat,
    });
  }

  if (requirements.completions30d !== undefined) {
    checks.push({
      key: 'completions30d',
      label: `${requirements.completions30d} ${statLabel} completions in 30 days`,
      current: activity.completions30d,
      target: requirements.completions30d,
      met: activity.completions30d >= requirements.completions30d,
    });
  }

  if (requirements.bestStreak !== undefined) {
    checks.push({
      key: 'bestStreak',
      label: `${requirements.bestStreak}+ current streak in ${statLabel}`,
      current: activity.bestStreak,
      target: requirements.bestStreak,
      met: activity.bestStreak >= requirements.bestStreak,
    });
  }

  return checks;
}

/**
 * Returns bonus offers whose category is focused, whose requirements are currently met, and
 * which have not already been accepted or dismissed. Order follows the catalog.
 */
export function getEligibleBonusQuests(context: BonusOfferContext): BonusOffer[] {
  const templates = context.templates ?? BONUS_QUEST_TEMPLATES;
  const focus = new Set(context.focusStats);
  const resolved = new Set([
    ...(context.acceptedTemplateIds ?? []),
    ...(context.dismissedTemplateIds ?? []),
  ]);
  const activities = new Map<StatType, CategoryActivity>();
  const offers: BonusOffer[] = [];

  for (const template of templates) {
    if (!focus.has(template.stat) || resolved.has(template.id)) continue;
    let activity = activities.get(template.stat);
    if (!activity) {
      activity = getCategoryActivity(
        template.stat,
        context.habits,
        context.completions,
        context.now,
      );
      activities.set(template.stat, activity);
    }
    const checks = evaluateBonusRequirements(template, context, activity);
    if (!checks.every((check) => check.met)) continue;
    offers.push({
      template,
      activity,
      reasons: checks.map((check) => check.label),
    });
  }

  return offers;
}
