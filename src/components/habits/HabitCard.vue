<script setup lang="ts">
import { computed } from 'vue';
import { useHabitsStore } from '../../stores/habits';
import { useHunterStore } from '../../stores/hunter';
import { useNotificationsStore } from '../../stores/notifications';
import { useShadowsStore } from '../../stores/shadows';
import { useAnimationStore } from '../../stores/animations';
import { useSFX } from '../../stores';
import Button from '../ui/Button.vue';
import Card from '../ui/Card.vue';
import DifficultyBadge from '../ui/DifficultyBadge.vue';
import StatBar from '../ui/StatBar.vue';
import type { Habit, StatType } from '../../types';
import { STAT_COLORS, STAT_ICONS } from '../../types';
import { currentTime } from '../../composables/useClock';
import { FREQUENCY_SHORT_LABELS, getRestDayMessage, getStreakUnit } from '../../utils/schedule';
import { getEffectiveChainLength, getFullChainBonus } from '../../utils/chain';
import { formatDeadlineDateTime, getDeadlineInfo } from '../../utils/deadline';

interface Props {
  habit: Habit;
  isTodayQuest?: boolean;
  completedToday?: boolean;
  streak?: number;
  xpReward?: number;
  /** True on an off-day for MWF / TTHS quests (card shows a locked rest-day state). */
  restDay?: boolean;
  restDayMessage?: string;
  /** Completions recorded in the current period (used for BiMonthly progress, e.g. 1/2). */
  completionCount?: number;
  periodTarget?: number;
}

const props = defineProps<Props>();

const habitsStore = useHabitsStore();
const hunterStore = useHunterStore();
const notificationsStore = useNotificationsStore();
const shadowsStore = useShadowsStore();
const animationStore = useAnimationStore();
const sfx = useSFX();

const statColor = computed(() => STAT_COLORS[props.habit.stat as StatType]);
const statIcon = computed(() => STAT_ICONS[props.habit.stat as StatType]);
const frequencyLabel = computed(() => FREQUENCY_SHORT_LABELS[props.habit.frequency]);
const displayStreak = computed(() => props.streak ?? props.habit.currentStreak);
const streakUnit = computed(() => getStreakUnit(props.habit.frequency, displayStreak.value));
const displayXpReward = computed(() => props.xpReward ?? props.habit.xpReward);

const isBiMonthly = computed(() => props.habit.frequency === 'BiMonthly');
const progressTarget = computed(() => props.periodTarget ?? (isBiMonthly.value ? 2 : 1));
const progressCurrent = computed(
  () => props.completionCount ?? (props.completedToday ? progressTarget.value : 0),
);
const isRestDay = computed(() => !!props.restDay && !props.completedToday);
const restMessage = computed(() => {
  if (!props.restDay) return '';
  if (props.restDayMessage) return props.restDayMessage;
  return getRestDayMessage(props.habit.frequency, currentTime());
});
const chainSize = computed(() => getEffectiveChainLength(props.habit));
const isChain = computed(() => chainSize.value !== null);
const chainProgress = computed(() => {
  const size = chainSize.value;
  if (!size) return 0;
  const fallback = props.completedToday ? size : 0;
  return Math.min(props.completionCount ?? fallback, size);
});
/** Stage that the Complete button will finish next (1-based). */
const nextChainStage = computed(() => Math.min(chainProgress.value + 1, chainSize.value ?? 1));
/** One-time bonus awarded when the final stage of the chain is completed. */
const fullChainBonus = computed(() =>
  chainSize.value ? getFullChainBonus(props.habit.xpReward) : 0,
);
const showPartialUndo = computed(() =>
  isChain.value
    ? !props.completedToday && chainProgress.value > 0
    : isBiMonthly.value && !props.completedToday && progressCurrent.value > 0,
);

const deadlineInfo = computed(() => {
  const now = currentTime();
  return getDeadlineInfo(props.habit.deadline, now);
});
const deadlineTitle = computed(() => {
  const deadline = props.habit.deadline;
  if (deadline == null || !Number.isFinite(deadline)) return undefined;
  return `Deadline: ${formatDeadlineDateTime(deadline)}`;
});
const deadlineClass = computed(() => {
  if (!deadlineInfo.value) return '';
  if (deadlineInfo.value.state === 'overdue') {
    return 'bg-hunter-red/15 text-hunter-red border-hunter-red/40';
  }
  if (deadlineInfo.value.state === 'soon') {
    return 'bg-hunter-gold/15 text-hunter-gold border-hunter-gold/40';
  }
  return 'bg-hunter-primary/10 text-hunter-primary border-hunter-primary/30';
});

const cardClass = computed(() => {
  const base = 'group relative overflow-hidden';
  if (props.completedToday && !props.isTodayQuest) {
    return `${base} opacity-60`;
  }
  if (isRestDay.value) {
    return `${base} opacity-80`;
  }
  return base;
});

function handleComplete() {
  if (props.completedToday || isRestDay.value) return;
  
  const result = habitsStore.completeHabit(props.habit.id);
  if (result) {
    const { xpGained } = result;
    
    // Play quest complete SFX
    sfx.play.questComplete();
    
    // Add XP to hunter
    const levelResult = hunterStore.addXp(xpGained, props.habit.stat);
    
    // Show notifications
    notificationsStore.questComplete(props.habit.name, xpGained, `${statIcon.value} ${props.habit.stat}`);
    
    if (levelResult.leveledUp) {
      notificationsStore.levelUp(hunterStore.state.level);
      sfx.play.levelUp();
    }
    if (levelResult.rankUp) {
      notificationsStore.rankUp(hunterStore.state.rank);
      sfx.play.rankUp();
    }
    if (levelResult.leveledUp || levelResult.rankUp) {
      // Only show the "rank up" variant when the rank actually changed
      animationStore.triggerLevelUp(
        hunterStore.state.level,
        levelResult.statPoints,
        levelResult.rankUp ? hunterStore.state.rank : undefined
      );
    }
    
    // Sync an existing shadow's level/rank, or extract a new one on 7-day milestones
    const habit = habitsStore.habits.find(h => h.id === props.habit.id);
    if (habit) {
      if (shadowsStore.hasShadow(habit.id)) {
        shadowsStore.syncShadowForHabit(habit);
      } else if (habit.currentStreak >= 7 && habit.currentStreak % 7 === 0) {
        const shadow = shadowsStore.extractShadow(habit);
        if (shadow) {
          notificationsStore.shadowExtracted(shadow.habitName, shadow.rank);
          sfx.play.shadowExtract();
        }
      }
    }
  }
}

function handleUncomplete() {
  const result = habitsStore.uncompleteHabit(props.habit.id);
  if (!result) return;

  // Reverse the XP that was awarded for the completion
  if (result.xpLost > 0) {
    hunterStore.removeXp(result.xpLost);
  }

  // If the streak dropped below what was needed for the shadow, remove it without opting the
  // quest out of future extraction (only an explicit Release banishes a shadow for good).
  const habit = habitsStore.habits.find(h => h.id === props.habit.id);
  const shadow = shadowsStore.shadows.find(s => s.habitId === props.habit.id);
  if (habit && shadow && habit.currentStreak < shadow.level * 7) {
    shadowsStore.removeShadow(shadow.id);
  }

  notificationsStore.show(
    'system',
    'Quest Undone',
    `${props.habit.name} • -${result.xpLost} XP`
  );
}
</script>

<template>
  <Card 
    variant="glow" 
    padding="md" 
    :class="cardClass"
  >
    <!-- Background glow effect -->
    <div
      class="absolute inset-0 opacity-5 transition-opacity duration-300 group-hover:opacity-10"
      aria-hidden="true"
      :style="{ background: `linear-gradient(135deg, ${statColor}20, transparent)` }"
    />
    
    <div class="relative flex flex-col gap-4">
      <!-- Header -->
      <div class="flex items-start justify-between gap-4">
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 mb-1.5 flex-wrap">
            <DifficultyBadge :difficulty="habit.difficulty" size="sm" />
            <span class="text-xs font-mono text-hunter-textMuted uppercase tracking-wider">
              {{ frequencyLabel }}
            </span>
          </div>
          
          <h3 class="font-cinzel text-hunter-text text-lg truncate">{{ habit.name }}</h3>
          
          <p v-if="habit.description" class="text-sm text-hunter-textMuted mt-1 line-clamp-2">{{ habit.description }}</p>

          <!-- Schedule, BiMonthly progress and optional deadline status -->
          <div
            v-if="isBiMonthly || isChain || restMessage || deadlineInfo"
            class="flex flex-wrap items-center gap-2 mt-2.5"
          >
            <span
              v-if="isBiMonthly"
              class="inline-flex items-center px-2 py-1 rounded-full border text-[11px] font-mono"
              :class="completedToday
                ? 'bg-hunter-primary/20 text-hunter-primary border-hunter-primary/40'
                : 'bg-hunter-gold/10 text-hunter-gold border-hunter-gold/30'"
            >
              {{ progressCurrent }}/{{ progressTarget }} this month
            </span>

            <span
              v-if="isChain"
              data-testid="chain-badge"
              class="inline-flex items-center px-2 py-1 rounded-full border text-[11px] font-mono"
              :class="completedToday
                ? 'bg-hunter-primary/20 text-hunter-primary border-hunter-primary/40'
                : 'bg-hunter-gold/10 text-hunter-gold border-hunter-gold/30'"
            >
              {{ chainProgress }}/{{ chainSize }} stages{{ completedToday ? ' • Chain complete' : ` • Next: Stage ${nextChainStage}/${chainSize}` }}
            </span>

            <span
              v-if="isChain"
              data-testid="chain-bonus"
              class="inline-flex items-center px-2 py-1 rounded-full border border-hunter-gold/30 bg-hunter-gold/10 text-hunter-gold text-[11px] font-mono"
            >
              Full chain +{{ fullChainBonus }} XP
            </span>

            <span
              v-if="restMessage"
              class="inline-flex items-center px-2 py-1 rounded-full border border-hunter-border bg-hunter-border/40 text-hunter-textMuted text-[11px] font-mono"
            >
              {{ restMessage }}
            </span>

            <span
              v-if="deadlineInfo"
              data-testid="deadline-badge"
              :title="deadlineTitle"
              :aria-label="deadlineTitle ? `${deadlineTitle}. ${deadlineInfo.label}` : deadlineInfo.label"
              class="inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[11px] font-mono"
              :class="deadlineClass"
            >
              <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 2m6-2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {{ deadlineInfo.label }}
            </span>
          </div>
        </div>
        
        <!-- Stat icon -->
        <div 
          class="flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center text-2xl"
          aria-hidden="true"
          :style="{ background: `linear-gradient(135deg, ${statColor}30, ${statColor}10)`, color: statColor }"
        >
          {{ statIcon }}
        </div>
      </div>
      
      <!-- Streak & XP -->
      <div class="flex items-center justify-between gap-4 pt-2 border-t border-hunter-border/30">
        <div class="flex items-center gap-3">
          <div class="flex items-center gap-1.5 text-hunter-gold">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" />
            </svg>
            <span class="font-mono font-bold">{{ displayStreak }}</span>
            <span class="text-hunter-textMuted">{{ streakUnit }}</span>
          </div>
          
          <div class="flex items-center gap-1.5 text-hunter-primary">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
            <span class="font-mono font-bold">+{{ displayXpReward }} XP</span>
          </div>
        </div>
        
        <div class="flex items-center gap-2 flex-wrap justify-end">
          <Button
            v-if="completedToday"
            size="md"
            variant="secondary"
            @click="handleUncomplete"
            :aria-label="isChain ? `Undo last stage for ${habit.name}` : `Undo completing ${habit.name}`"
          >
            Undo
          </Button>
          <Button
            v-else-if="isRestDay"
            size="md"
            variant="secondary"
            disabled
            :aria-label="`${habit.name} is locked on a rest day. ${restMessage}`"
          >
            Rest Day
          </Button>
          <template v-else>
            <Button
              v-if="showPartialUndo"
              size="md"
              variant="secondary"
              @click="handleUncomplete"
              :aria-label="isChain ? `Undo last stage for ${habit.name}` : `Undo last completion for ${habit.name}`"
            >
              Undo
            </Button>
            <Button
              size="md"
              variant="primary"
              @click="handleComplete"
              :aria-label="isChain ? `Complete Stage ${nextChainStage}/${chainSize} for ${habit.name}` : `Complete ${habit.name}`"
            >
              {{ isChain ? `Complete Stage ${nextChainStage}/${chainSize}` : 'Complete' }}
            </Button>
          </template>
        </div>
      </div>
      
      <!-- Stat progress bar -->
      <StatBar
        :stat="habit.stat"
        :value="habit.completions.length"
        :max="50"
        :showLabel="false"
        :showValue="false"
        size="sm"
      />
    </div>
  </Card>
</template>

<style scoped>
.animate-xp-gain {
  animation: xpGain 0.5s ease-out;
}
@keyframes xpGain {
  0% { transform: scale(1); }
  50% { transform: scale(1.05); }
  100% { transform: scale(1); }
}
</style>