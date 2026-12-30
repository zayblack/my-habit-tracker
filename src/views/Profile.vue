<script setup lang="ts">
import { computed, ref, type ComponentPublicInstance } from 'vue';
import { useHabitsStore } from '../stores/habits';
import { useHunterStore } from '../stores/hunter';
import { useShadowsStore } from '../stores/shadows';
import Card from '../components/ui/Card.vue';
import RankBadge from '../components/ui/RankBadge.vue';
import StatBar from '../components/ui/StatBar.vue';
import Button from '../components/ui/Button.vue';
import FocusCategoryToggles from '../components/bonus/FocusCategoryToggles.vue';
import { formatDate, formatDayKey, startOfDay, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, isSameMonth } from '../utils/dates';
import { currentTime } from '../composables/useClock';
import { getCompletionMeta } from '../utils/completions';
import { FREQUENCY_LABELS, getQuestStreak, getStreakUnit } from '../utils/schedule';
import { getChainStreak, getEffectiveChainLength } from '../utils/chain';
import type { Habit, StatType } from '../types';
import { STAT_COLORS, STAT_ICONS, STAT_LABELS } from '../types';

const habitsStore = useHabitsStore();
const hunterStore = useHunterStore();
const shadowsStore = useShadowsStore();

const viewModes = ['overview', 'habit', 'calendar'] as const;
type ViewMode = (typeof viewModes)[number];

const selectedHabit = ref<Habit | null>(null);
const viewMode = ref<ViewMode>('overview');
const tabRefs = ref<HTMLButtonElement[]>([]);

const activeHabits = computed(() => habitsStore.habits.filter(h => h.isActive));
const totalCompletions = computed(() => habitsStore.completions.length);

const currentStreak = computed(() => {
  const completedDays = new Set(habitsStore.completions.map(c => formatDayKey(c.completedAt)));
  let streak = 0;
  let checkDate = startOfDay(new Date(currentTime()));

  while (completedDays.has(formatDayKey(checkDate))) {
    streak++;
    checkDate = addDays(checkDate, -1);
  }
  return streak;
});

const completionsByDate = computed(() => {
  const map: Record<string, number> = {};
  for (const c of habitsStore.completions) {
    const date = formatDayKey(c.completedAt);
    map[date] = (map[date] || 0) + 1;
  }
  return map;
});

const habitStats = computed(() => {
  const stats: Record<StatType, { completions: number; xp: number }> = {
    STR: { completions: 0, xp: 0 },
    AGI: { completions: 0, xp: 0 },
    INT: { completions: 0, xp: 0 },
    VIT: { completions: 0, xp: 0 },
    SENSE: { completions: 0, xp: 0 },
  };
  
  for (const c of habitsStore.completions) {
    const meta = getCompletionMeta(c, habitsStore.habits);
    if (meta.stat) {
      stats[meta.stat].completions++;
      stats[meta.stat].xp += c.xpGained;
    }
  }
  return stats;
});

const calendarWeeks = computed(() => {
  const now = new Date(currentTime());
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);

  const weeks: Date[][] = [];
  let currentWeek: Date[] = [];
  let current = new Date(calendarStart);

  while (current <= calendarEnd) {
    currentWeek.push(new Date(current));
    if (current.getDay() === 6) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
    current = addDays(current, 1);
  }
  if (currentWeek.length > 0) weeks.push(currentWeek);

  const todayKey = formatDayKey(now);
  return weeks.map(week => week.map(date => {
    const key = formatDayKey(date);
    return {
      date,
      inMonth: isSameMonth(date, monthStart),
      isToday: key === todayKey,
      completions: completionsByDate.value[key] || 0,
    };
  }));
});

const habitCompletions = computed(() => 
  selectedHabit.value 
    ? habitsStore.completions.filter(c => c.habitId === selectedHabit.value!.id)
        .sort((a, b) => b.completedAt - a.completedAt)
    : []
);

const habitStreak = computed(() => {
  // Subscribe to the shared clock so streaks roll over at midnight
  const now = currentTime();
  if (!selectedHabit.value) return { current: 0, longest: 0 };
  const habit = selectedHabit.value;
  const dates = habitsStore.completions
    .filter(c => c.habitId === habit.id)
    .map(c => c.completedAt);
  const chainLength = getEffectiveChainLength(habit);
  return chainLength
    ? getChainStreak(habit.frequency, dates, chainLength, now)
    : getQuestStreak(habit.frequency, dates, now);
});

function selectHabit(habit: Habit) {
  selectedHabit.value = habit;
  viewMode.value = 'habit';
}

function closeHabitDetail() {
  selectedHabit.value = null;
  viewMode.value = 'overview';
}

function selectTab(mode: ViewMode) {
  viewMode.value = mode;
  if (mode !== 'habit') selectedHabit.value = null;
}

function setTabRef(el: Element | ComponentPublicInstance | null, index: number) {
  if (el instanceof HTMLButtonElement) tabRefs.value[index] = el;
}

function focusTab(index: number) {
  const next = (index + viewModes.length) % viewModes.length;
  selectTab(viewModes[next]);
  tabRefs.value[next]?.focus();
}

function handleTabKeydown(event: KeyboardEvent, index: number) {
  switch (event.key) {
    case 'ArrowRight':
      event.preventDefault();
      focusTab(index + 1);
      break;
    case 'ArrowLeft':
      event.preventDefault();
      focusTab(index - 1);
      break;
    case 'Home':
      event.preventDefault();
      focusTab(0);
      break;
    case 'End':
      event.preventDefault();
      focusTab(viewModes.length - 1);
      break;
  }
}
</script>

<template>
  <div class="min-h-screen bg-hunter-bg text-hunter-text font-sans">
    <div class="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%2300d4ff\' fill-opacity=\'0.02\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-50" />
    </div>
    
    <div class="relative max-w-4xl mx-auto px-4 py-6 pb-safe space-y-6">
      <!-- Header -->
      <header class="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 class="font-cinzel text-3xl sm:text-4xl text-hunter-gold tracking-tighter">Hunter Profile</h1>
          <p class="text-hunter-textMuted font-mono text-sm mt-1">Your journey through the System</p>
        </div>
        <div class="flex items-center gap-4">
          <RankBadge :rank="hunterStore.state.rank" size="lg" />
        </div>
      </header>

      <!-- Tab Navigation -->
      <div class="flex gap-2 border-b border-hunter-border/50 overflow-x-auto" role="tablist" aria-label="Profile views">
        <button
          v-for="(mode, index) in viewModes"
          :key="mode"
          :ref="(el) => setTabRef(el, index)"
          type="button"
          role="tab"
          :id="`profile-tab-${mode}`"
          :aria-selected="viewMode === mode"
          :aria-controls="`profile-panel-${mode}`"
          :tabindex="viewMode === mode ? 0 : -1"
          @click="selectTab(mode)"
          @keydown="handleTabKeydown($event, index)"
          :class="[
            'px-4 py-2.5 min-h-[44px] text-sm font-mono rounded-t-xl transition-all whitespace-nowrap',
            viewMode === mode
              ? 'bg-hunter-primary/20 text-hunter-primary border-b-2 border-hunter-primary'
              : 'text-hunter-textMuted hover:text-hunter-text'
          ]"
        >
          {{ mode.charAt(0).toUpperCase() + mode.slice(1) }}
        </button>
      </div>

      <!-- Overview Tab -->
      <div
        v-if="viewMode === 'overview'"
        id="profile-panel-overview"
        role="tabpanel"
        aria-labelledby="profile-tab-overview"
        class="space-y-6 animate-in"
      >
        <!-- Stats Summary -->
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card variant="glow" padding="lg" class="text-center">
            <p class="font-cinzel text-hunter-gold text-3xl">{{ hunterStore.state.level }}</p>
            <p class="text-hunter-textMuted text-xs font-mono">Level</p>
          </Card>
          <Card variant="glow" padding="lg" class="text-center">
            <p class="font-cinzel text-hunter-gold text-3xl">{{ totalCompletions }}</p>
            <p class="text-hunter-textMuted text-xs font-mono">Total Quests</p>
          </Card>
          <Card variant="glow" padding="lg" class="text-center">
            <p class="font-cinzel text-hunter-gold text-3xl">{{ currentStreak }}</p>
            <p class="text-hunter-textMuted text-xs font-mono">Current Streak</p>
          </Card>
          <Card variant="glow" padding="lg" class="text-center">
            <p class="font-cinzel text-hunter-gold text-3xl">{{ shadowsStore.totalShadows }}</p>
            <p class="text-hunter-textMuted text-xs font-mono">Shadows</p>
          </Card>
        </div>

        <!-- Stat Breakdown -->
        <Card variant="glow" padding="lg">
          <h3 class="font-cinzel text-hunter-gold text-lg mb-4">Stat Mastery</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div v-for="stat in ['STR', 'AGI', 'INT', 'VIT', 'SENSE']" :key="stat" class="bg-hunter-bg border border-hunter-border/50 rounded-xl p-4">
              <StatBar
                :stat="stat as StatType"
                :value="habitStats[stat].xp"
                :max="5000"
                :showLabel="true"
                :showValue="true"
                size="sm"
              />
              <p class="text-xs text-hunter-textMuted mt-2 text-center">{{ habitStats[stat].completions }} completions</p>
            </div>
          </div>
        </Card>

        <!-- Focus Categories -->
        <Card variant="glow" padding="lg">
          <h3 class="font-cinzel text-hunter-gold text-lg mb-1">Focus Categories</h3>
          <p class="text-hunter-textMuted font-mono text-xs mb-4">
            Choose what you want to improve. Bonus quests in these categories can unlock as you progress.
          </p>
          <FocusCategoryToggles />
        </Card>

        <!-- Active Habits Quick View -->
        <Card variant="glow" padding="lg">
          <h3 class="font-cinzel text-hunter-gold text-lg mb-4">Active Quests</h3>
          <div v-if="activeHabits.length === 0" class="text-center py-8 text-hunter-textMuted">
            No active quests. Create one in the Quests tab.
          </div>
          <div v-else class="space-y-3">
            <button
              v-for="habit in activeHabits"
              :key="habit.id"
              type="button"
              @click="selectHabit(habit)"
              class="w-full min-h-[44px] p-4 bg-hunter-bg border border-hunter-border/50 rounded-xl hover:border-hunter-primary/50 transition-all flex items-center justify-between gap-4 text-left"
              :aria-label="`View details for ${habit.name}`"
            >
              <span class="flex items-center gap-3">
                <span class="w-10 h-10 rounded-lg flex items-center justify-center" aria-hidden="true" :style="{ background: `linear-gradient(135deg, ${STAT_COLORS[habit.stat]}30, ${STAT_COLORS[habit.stat]}10)`, color: STAT_COLORS[habit.stat] }">
                  {{ STAT_ICONS[habit.stat] }}
                </span>
                <span>
                  <span class="block font-cinzel text-hunter-text">{{ habit.name }}</span>
                  <span class="block text-xs font-mono text-hunter-textMuted">{{ habit.currentStreak }} {{ getStreakUnit(habit.frequency, habit.currentStreak) }} streak • {{ habit.completions.length }} total</span>
                </span>
              </span>
              <span class="text-hunter-primary font-mono text-sm whitespace-nowrap">View Details</span>
            </button>
          </div>
        </Card>
      </div>

      <!-- Habit Detail Tab -->
      <div
        v-if="viewMode === 'habit' && selectedHabit"
        id="profile-panel-habit"
        role="tabpanel"
        aria-labelledby="profile-tab-habit"
        class="space-y-6 animate-in"
      >
        <Button variant="ghost" size="sm" @click="closeHabitDetail" class="text-hunter-textMuted hover:text-hunter-text">
          ← Back to Overview
        </Button>
        
        <Card variant="glow" padding="lg">
          <div class="flex items-center gap-4 mb-6">
            <div class="w-16 h-16 rounded-xl flex items-center justify-center text-3xl" aria-hidden="true" :style="{ background: `linear-gradient(135deg, ${STAT_COLORS[selectedHabit.stat]}30, ${STAT_COLORS[selectedHabit.stat]}10)`, color: STAT_COLORS[selectedHabit.stat] }">
              {{ STAT_ICONS[selectedHabit.stat] }}
            </div>
            <div>
              <h2 class="font-cinzel text-hunter-text text-2xl">{{ selectedHabit.name }}</h2>
              <p class="text-hunter-textMuted">{{ STAT_LABELS[selectedHabit.stat] }} • {{ selectedHabit.difficulty }} • {{ FREQUENCY_LABELS[selectedHabit.frequency] }}</p>
            </div>
          </div>

          <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div class="bg-hunter-bg border border-hunter-border/50 rounded-xl p-4 text-center">
              <p class="font-cinzel text-hunter-gold text-2xl">{{ habitStreak.current }}</p>
              <p class="text-hunter-textMuted text-xs font-mono">Current Streak</p>
            </div>
            <div class="bg-hunter-bg border border-hunter-border/50 rounded-xl p-4 text-center">
              <p class="font-cinzel text-hunter-gold text-2xl">{{ habitStreak.longest }}</p>
              <p class="text-hunter-textMuted text-xs font-mono">Longest Streak</p>
            </div>
            <div class="bg-hunter-bg border border-hunter-border/50 rounded-xl p-4 text-center">
              <p class="font-cinzel text-hunter-gold text-2xl">{{ selectedHabit.completions.length }}</p>
              <p class="text-hunter-textMuted text-xs font-mono">Total Completions</p>
            </div>
            <div class="bg-hunter-bg border border-hunter-border/50 rounded-xl p-4 text-center">
              <p class="font-cinzel text-hunter-gold text-2xl">{{ selectedHabit.completions.length * selectedHabit.xpReward }}</p>
              <p class="text-hunter-textMuted text-xs font-mono">Total XP Earned</p>
            </div>
          </div>

          <div class="border-t border-hunter-border/30 pt-6">
            <h3 class="font-cinzel text-hunter-gold text-lg mb-4">Completion History</h3>
            <div v-if="habitCompletions.length === 0" class="text-center py-8 text-hunter-textMuted">
              No completions yet. Start your streak!
            </div>
            <div v-else class="space-y-2 max-h-96 overflow-y-auto">
              <div
                v-for="c in habitCompletions"
                :key="c.id"
                class="flex items-center justify-between p-3 bg-hunter-bg border border-hunter-border/50 rounded-lg"
              >
                <div class="flex items-center gap-3">
                  <div class="w-8 h-8 rounded-full bg-hunter-primary/20 flex items-center justify-center text-hunter-primary text-sm font-bold">
                    +{{ c.xpGained }}
                  </div>
                  <div>
                    <p class="font-mono text-hunter-text">{{ formatDate(c.completedAt) }}</p>
                    <p class="text-xs text-hunter-textMuted">Streak: {{ c.streakAtCompletion }}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <!-- Calendar Tab -->
      <div
        v-if="viewMode === 'calendar'"
        id="profile-panel-calendar"
        role="tabpanel"
        aria-labelledby="profile-tab-calendar"
        class="animate-in"
      >
        <Card variant="glow" padding="lg">
          <h3 class="font-cinzel text-hunter-gold text-lg mb-4">Completion Calendar</h3>
          <p class="text-hunter-textMuted text-sm mb-6">Green days show quest completions. Darker = more completions.</p>
          
          <div class="overflow-x-auto">
            <table class="w-full border-collapse">
              <caption class="sr-only">Monthly quest completion calendar</caption>
              <thead>
                <tr>
                  <th v-for="d in ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']" :key="d" class="text-xs font-mono text-hunter-textMuted py-2 px-1">{{ d }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="week in calendarWeeks" :key="week[0]?.date?.toISOString()">
                  <td v-for="day in week" :key="day.date?.toISOString()" class="w-10 h-10">
                    <div
                      v-if="day.inMonth"
                      role="img"
                      class="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-mono transition-all"
                      :aria-label="`${formatDate(day.date.getTime())}: ${day.completions} completion${day.completions === 1 ? '' : 's'}${day.isToday ? ', today' : ''}`"
                      :class="[
                        day.completions > 0
                          ? 'bg-hunter-primary'
                          : 'bg-hunter-border/30',
                        day.isToday ? 'ring-2 ring-hunter-gold' : '',
                        day.completions > 3 ? 'bg-hunter-primary/80' : '',
                        day.completions > 1 ? 'bg-hunter-primary/60' : '',
                      ]"
                      :style="day.completions > 0 ? { boxShadow: '0 0 10px rgba(0, 212, 255, 0.5)' } : {}"
                    >
                      {{ day.date.getDate() }}
                    </div>
                    <div v-else class="w-8 h-8" aria-hidden="true" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="flex items-center justify-center gap-4 mt-4 text-xs font-mono text-hunter-textMuted">
            <div class="flex items-center gap-2">
              <div class="w-4 h-4 rounded bg-hunter-border/30" aria-hidden="true" />
              <span>No completions</span>
            </div>
            <div class="flex items-center gap-2">
              <div class="w-4 h-4 rounded bg-hunter-primary/40" aria-hidden="true" />
              <span>1-2 completions</span>
            </div>
            <div class="flex items-center gap-2">
              <div class="w-4 h-4 rounded bg-hunter-primary/60" aria-hidden="true" />
              <span>3+ completions</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  </div>
</template>