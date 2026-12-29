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

interface Props {
  habit: Habit;
  isTodayQuest?: boolean;
  completedToday?: boolean;
  streak?: number;
  xpReward?: number;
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
const isWeekly = computed(() => props.habit.frequency === 'Weekly');
const displayStreak = computed(() => props.streak ?? props.habit.currentStreak);
const streakUnit = computed(() => {
  const base = isWeekly.value ? 'week' : 'day';
  return displayStreak.value === 1 ? base : `${base}s`;
});
const displayXpReward = computed(() => props.xpReward ?? props.habit.xpReward);

const cardClass = computed(() => {
  const base = 'group relative overflow-hidden';
  if (props.completedToday && !props.isTodayQuest) {
    return `${base} opacity-60`;
  }
  return base;
});

function handleComplete() {
  if (props.completedToday) return;
  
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
    
    // Check for shadow extraction
    const habit = habitsStore.habits.find(h => h.id === props.habit.id);
    if (habit && habit.currentStreak >= 7 && habit.currentStreak % 7 === 0) {
      const shadow = shadowsStore.extractShadow(habit);
      if (shadow) {
        notificationsStore.shadowExtracted(shadow.habitName, shadow.rank);
        sfx.play.shadowExtract();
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

  // If the streak dropped below what was needed for the shadow, remove it
  const habit = habitsStore.habits.find(h => h.id === props.habit.id);
  const shadow = shadowsStore.shadows.find(s => s.habitId === props.habit.id);
  if (habit && shadow && habit.currentStreak < shadow.level * 7) {
    shadowsStore.dismissShadow(shadow.id);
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
              {{ habit.frequency === 'Daily' ? 'DAILY' : 'WEEKLY' }}
            </span>
          </div>
          
          <h3 class="font-cinzel text-hunter-text text-lg truncate">{{ habit.name }}</h3>
          
          <p v-if="habit.description" class="text-sm text-hunter-textMuted mt-1 line-clamp-2">{{ habit.description }}</p>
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
        
        <div class="flex items-center gap-2">
          <Button
            v-if="!completedToday || !isTodayQuest"
            size="md"
            variant="primary"
            @click="completedToday ? handleUncomplete() : handleComplete()"
            :class="completedToday ? 'animate-xp-gain' : ''"
            :aria-label="completedToday ? `Undo completing ${habit.name}` : `Complete ${habit.name}`"
          >
            {{ completedToday ? 'Undo' : 'Complete' }}
          </Button>
          
          <div v-else class="flex items-center gap-2 text-hunter-primary">
            <svg class="w-5 h-5 animate-pulse" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
              <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
            </svg>
            <span class="text-sm font-mono">Completed</span>
          </div>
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