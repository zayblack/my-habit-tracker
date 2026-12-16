<script setup lang="ts">
import { onMounted, computed, ref } from 'vue';
import { useHabitsStore } from '../stores/habits';
import { useHunterStore } from '../stores/hunter';
import { useShadowsStore } from '../stores/shadows';
import Card from '../components/ui/Card.vue';
import RankBadge from '../components/ui/RankBadge.vue';
import StatBar from '../components/ui/StatBar.vue';
import Button from '../components/ui/Button.vue';
import { formatDate, startOfDay, getStreak, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, isSameMonth, isToday } from '../utils/dates';
import type { Habit, StatType } from '../types';
import { STAT_COLORS, STAT_ICONS, STAT_LABELS } from '../types';

const habitsStore = useHabitsStore();
const hunterStore = useHunterStore();
const shadowsStore = useShadowsStore();

const selectedHabit = ref<Habit | null>(null);
const viewMode = ref<'overview' | 'habit' | 'calendar'>('overview');

onMounted(() => {
  habitsStore.load();
  hunterStore.load();
  shadowsStore.load();
});

const activeHabits = computed(() => habitsStore.habits.filter(h => h.isActive));
const totalCompletions = computed(() => habitsStore.completions.length);

const currentStreak = computed(() => {
  let streak = 0;
  const today = startOfDay();
  let checkDate = new Date(today);
  
  while (true) {
    const dayStart = startOfDay(checkDate).getTime();
    const dayEnd = dayStart + 86400000;
    const hasCompletion = habitsStore.completions.some(c => 
      c.completedAt >= dayStart && c.completedAt < dayEnd
    );
    if (hasCompletion) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
});

const completionsByDate = computed(() => {
  const map: Record<string, number> = {};
  for (const c of habitsStore.completions) {
    const date = formatDate(c.completedAt);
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
    const habit = habitsStore.habits.find(h => h.id === c.habitId);
    if (habit) {
      stats[habit.stat].completions++;
      stats[habit.stat].xp += c.xpGained;
    }
  }
  return stats;
});

const calendarWeeks = computed(() => {
  const now = new Date();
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
  
  return weeks.map(week => week.map(date => {
    const dateStr = formatDate(date.getTime());
    const completions = completionsByDate.value[dateStr] || 0;
    return {
      date,
      inMonth: isSameMonth(date, now),
      isToday: isToday(date),
      completions,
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
  if (!selectedHabit.value) return { current: 0, longest: 0 };
  const dates = habitsStore.completions
    .filter(c => c.habitId === selectedHabit.value!.id)
    .map(c => c.completedAt);
  return getStreak(dates);
});

function selectHabit(habit: Habit) {
  selectedHabit.value = habit;
  viewMode.value = 'habit';
}

function closeHabitDetail() {
  selectedHabit.value = null;
  viewMode.value = 'overview';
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
      <div class="flex gap-2 border-b border-hunter-border/50">
        <button
          v-for="mode in ['overview', 'habit', 'calendar']"
          :key="mode"
          @click="viewMode = mode as any; selectedHabit = null"
          :class="[
            'px-4 py-2 text-sm font-mono rounded-t-xl transition-all',
            viewMode === mode
              ? 'bg-hunter-primary/20 text-hunter-primary border-b-2 border-hunter-primary'
              : 'text-hunter-textMuted hover:text-hunter-text'
          ]"
        >
          {{ mode.charAt(0).toUpperCase() + mode.slice(1) }}
        </button>
      </div>

      <!-- Overview Tab -->
      <div v-if="viewMode === 'overview'" class="space-y-6 animate-in">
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

        <!-- Active Habits Quick View -->
        <Card variant="glow" padding="lg">
          <h3 class="font-cinzel text-hunter-gold text-lg mb-4">Active Quests</h3>
          <div v-if="activeHabits.length === 0" class="text-center py-8 text-hunter-textMuted">
            No active quests. Create one in the Quests tab.
          </div>
          <div v-else class="space-y-3">
            <div
              v-for="habit in activeHabits"
              :key="habit.id"
              @click="selectHabit(habit)"
              class="p-4 bg-hunter-bg border border-hunter-border/50 rounded-xl hover:border-hunter-primary/50 transition-all cursor-pointer flex items-center justify-between gap-4"
            >
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-lg flex items-center justify-center" :style="{ background: `linear-gradient(135deg, ${STAT_COLORS[habit.stat]}30, ${STAT_COLORS[habit.stat]}10)`, color: STAT_COLORS[habit.stat] }">
                  {{ STAT_ICONS[habit.stat] }}
                </div>
                <div>
                  <p class="font-cinzel text-hunter-text">{{ habit.name }}</p>
                  <p class="text-xs font-mono text-hunter-textMuted">{{ habit.currentStreak }} day streak • {{ habit.completions.length }} total</p>
                </div>
              </div>
              <span class="text-hunter-primary font-mono text-sm">View Details</span>
            </div>
          </div>
        </Card>
      </div>

      <!-- Habit Detail Tab -->
      <div v-if="viewMode === 'habit' && selectedHabit" class="space-y-6 animate-in">
        <Button variant="ghost" size="sm" @click="closeHabitDetail" class="text-hunter-textMuted hover:text-hunter-text">
          ← Back to Overview
        </Button>
        
        <Card variant="glow" padding="lg">
          <div class="flex items-center gap-4 mb-6">
            <div class="w-16 h-16 rounded-xl flex items-center justify-center text-3xl" :style="{ background: `linear-gradient(135deg, ${STAT_COLORS[selectedHabit.stat]}30, ${STAT_COLORS[selectedHabit.stat]}10)`, color: STAT_COLORS[selectedHabit.stat] }">
              {{ STAT_ICONS[selectedHabit.stat] }}
            </div>
            <div>
              <h2 class="font-cinzel text-hunter-text text-2xl">{{ selectedHabit.name }}</h2>
              <p class="text-hunter-textMuted">{{ STAT_LABELS[selectedHabit.stat] }} • {{ selectedHabit.difficulty }} • {{ selectedHabit.frequency }}</p>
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
      <div v-if="viewMode === 'calendar'" class="animate-in">
        <Card variant="glow" padding="lg">
          <h3 class="font-cinzel text-hunter-gold text-lg mb-4">Completion Calendar</h3>
          <p class="text-hunter-textMuted text-sm mb-6">Green days show quest completions. Darker = more completions.</p>
          
          <div class="overflow-x-auto">
            <table class="w-full border-collapse">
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
                      class="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-mono transition-all"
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
                    <div v-else class="w-8 h-8" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="flex items-center justify-center gap-4 mt-4 text-xs font-mono text-hunter-textMuted">
            <div class="flex items-center gap-2">
              <div class="w-4 h-4 rounded bg-hunter-border/30" />
              <span>No completions</span>
            </div>
            <div class="flex items-center gap-2">
              <div class="w-4 h-4 rounded bg-hunter-primary/40" />
              <span>1-2 completions</span>
            </div>
            <div class="flex items-center gap-2">
              <div class="w-4 h-4 rounded bg-hunter-primary/60" />
              <span>3+ completions</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  </div>
</template>