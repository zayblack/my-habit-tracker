<script setup lang="ts">
import { computed, ref } from 'vue';
import { useHabitsStore } from '../stores/habits';
import { useHunterStore } from '../stores/hunter';
import Card from '../components/ui/Card.vue';
import Button from '../components/ui/Button.vue';
import StatBar from '../components/ui/StatBar.vue';
import {
  addDays,
  dayDiff,
  endOfMonth,
  endOfWeek,
  formatDate,
  formatDayKey,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from '../utils/dates';
import { toCsv } from '../utils/csv';
import { getCompletionMeta } from '../utils/completions';
import { currentTime } from '../composables/useClock';
import type { StatType, QuestDifficulty } from '../types';
import { DIFFICULTY_COLORS } from '../types';
import { useDialog } from '../composables/useDialog';

const difficulties: QuestDifficulty[] = ['Easy', 'Normal', 'Hard', 'S-Rank'];
const defaultDifficultyColor = '#94a3b8';

function getDifficultyColorTemplate(difficulty: QuestDifficulty | undefined): string {
  return difficulty ? DIFFICULTY_COLORS[difficulty] ?? defaultDifficultyColor : defaultDifficultyColor;
}

const habitsStore = useHabitsStore();
const hunterStore = useHunterStore();

const selectedPeriod = ref<'week' | 'month' | 'year' | 'all'>('month');
const selectedStat = ref<StatType | 'all'>('all');
const showExportModal = ref(false);
const exportData = ref('');
const exportDialogRef = ref<HTMLElement | null>(null);

const periodOptions = [
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'This Month' },
  { value: 'year', label: 'This Year' },
  { value: 'all', label: 'All Time' },
];

const statOptions = [
  { value: 'all', label: 'All Stats' },
  { value: 'STR', label: 'Strength' },
  { value: 'AGI', label: 'Agility' },
  { value: 'INT', label: 'Intelligence' },
  { value: 'VIT', label: 'Vitality' },
  { value: 'SENSE', label: 'Sense' },
];

const completionsInPeriod = computed(() => {
  const now = currentTime();
  const today = new Date(now);
  let startTime: number;

  switch (selectedPeriod.value) {
    case 'week':
      startTime = startOfWeek(today).getTime();
      break;
    case 'month':
      startTime = startOfMonth(today).getTime();
      break;
    case 'year':
      startTime = startOfYear(today).getTime();
      break;
    default:
      startTime = 0;
  }

  return habitsStore.completions.filter(c => c.completedAt >= startTime && c.completedAt <= now);
});

const xpByStat = computed(() => {
  const stats: Record<StatType, number> = { STR: 0, AGI: 0, INT: 0, VIT: 0, SENSE: 0 };
  for (const c of completionsInPeriod.value) {
    const meta = getCompletionMeta(c, habitsStore.habits);
    if (meta.stat) stats[meta.stat] += c.xpGained;
  }
  return stats;
});

const questsByDifficulty = computed(() => {
  const diffs: Record<string, number> = { Easy: 0, Normal: 0, Hard: 0, 'S-Rank': 0 };
  for (const c of completionsInPeriod.value) {
    const meta = getCompletionMeta(c, habitsStore.habits);
    if (meta.difficulty) diffs[meta.difficulty] = (diffs[meta.difficulty] || 0) + 1;
  }
  return diffs;
});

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

const longestStreak = computed(() => {
  const dayStarts = [
    ...new Set(
      habitsStore.completions.map(c => startOfDay(new Date(c.completedAt)).getTime()),
    ),
  ].sort((a, b) => a - b);

  let maxStreak = 0;
  let current = 0;
  let lastDate: number | null = null;

  for (const date of dayStarts) {
    if (lastDate === null) {
      current = 1;
    } else if (dayDiff(date, lastDate) === 1) {
      current++;
    } else {
      maxStreak = Math.max(maxStreak, current);
      current = 1;
    }
    lastDate = date;
  }
  return Math.max(maxStreak, current);
});

const totalXpInPeriod = computed(() => 
  completionsInPeriod.value.reduce((sum, c) => sum + c.xpGained, 0)
);

const avgXpPerDay = computed(() => {
  const today = startOfDay(new Date(currentTime()));
  let days: number;

  switch (selectedPeriod.value) {
    case 'week':
      days = dayDiff(today.getTime(), startOfWeek(today).getTime()) + 1;
      break;
    case 'month':
      days = dayDiff(today.getTime(), startOfMonth(today).getTime()) + 1;
      break;
    case 'year':
      days = dayDiff(today.getTime(), startOfYear(today).getTime()) + 1;
      break;
    default: {
      const timestamps = [
        ...habitsStore.completions.map(c => c.completedAt),
        ...habitsStore.habits.map(h => h.createdAt),
      ];
      if (timestamps.length === 0) {
        days = 1;
      } else {
        const earliest = startOfDay(new Date(Math.min(...timestamps)));
        days = dayDiff(today.getTime(), earliest.getTime()) + 1;
      }
    }
  }

  return Math.round(totalXpInPeriod.value / Math.max(1, days));
});

const xpVelocity = computed(() => {
  const now = currentTime();
  const today = new Date(now);
  const thisWeekStart = startOfWeek(today).getTime();
  const lastWeekStart = startOfWeek(addDays(today, -7)).getTime();

  const thisWeek = habitsStore.completions
    .filter(c => c.completedAt >= thisWeekStart && c.completedAt <= now)
    .reduce((sum, c) => sum + c.xpGained, 0);

  const lastWeek = habitsStore.completions
    .filter(c => c.completedAt >= lastWeekStart && c.completedAt < thisWeekStart)
    .reduce((sum, c) => sum + c.xpGained, 0);

  return { thisWeek, lastWeek, change: thisWeek - lastWeek };
});

function handleExport() {
  const data = {
    period: selectedPeriod.value,
    stat: selectedStat.value,
    generatedAt: Date.now(),
    summary: {
      totalXp: totalXpInPeriod.value,
      totalCompletions: completionsInPeriod.value.length,
      currentStreak: currentStreak.value,
      longestStreak: longestStreak.value,
      avgXpPerDay: avgXpPerDay.value,
      xpByStat: xpByStat.value,
      questsByDifficulty: questsByDifficulty.value,
    },
    completions: completionsInPeriod.value.map(c => {
      const meta = getCompletionMeta(c, habitsStore.habits);
      return {
        date: formatDate(c.completedAt),
        xp: c.xpGained,
        streak: c.streakAtCompletion,
        habit: meta.name,
        difficulty: meta.difficulty,
        stat: meta.stat,
      };
    }),
  };
  exportData.value = JSON.stringify(data, null, 2);
  showExportModal.value = true;
}

function exportCSV() {
  const headers = ['Date', 'Habit', 'Difficulty', 'Stat', 'XP', 'Streak'];
  const rows = completionsInPeriod.value.map(c => {
    const meta = getCompletionMeta(c, habitsStore.habits);
    return [
      formatDate(c.completedAt),
      meta.name,
      meta.difficulty || '',
      meta.stat || '',
      c.xpGained.toString(),
      c.streakAtCompletion.toString(),
    ];
  });
  const csv = toCsv([headers, ...rows]);
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hunter-log-${selectedPeriod.value}-${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function generateWeeklyReport() {
  const data = {
    type: 'weekly-report',
    weekStart: formatDate(startOfWeek().getTime()),
    weekEnd: formatDate(endOfWeek().getTime()),
    generatedAt: Date.now(),
    hunter: {
      level: hunterStore.state.level,
      rank: hunterStore.state.rank,
      totalXp: hunterStore.state.totalXp,
      stats: hunterStore.state.stats,
    },
    summary: {
      totalXp: totalXpInPeriod.value,
      completions: completionsInPeriod.value.length,
      currentStreak: currentStreak.value,
      longestStreak: longestStreak.value,
      avgXpPerDay: avgXpPerDay.value,
    },
    completions: completionsInPeriod.value.map(c => {
      const meta = getCompletionMeta(c, habitsStore.habits);
      return {
        date: formatDate(c.completedAt),
        xp: c.xpGained,
        streak: c.streakAtCompletion,
        habit: meta.name,
        difficulty: meta.difficulty,
        stat: meta.stat,
      };
    }),
    stats: xpByStat.value,
    difficulty: questsByDifficulty.value,
  };
  exportData.value = JSON.stringify(data, null, 2);
  showExportModal.value = true;
}

function closeExportModal() {
  showExportModal.value = false;
}

function downloadExport() {
  const blob = new Blob([exportData.value], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hunter-analytics-${selectedPeriod.value}-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showExportModal.value = false;
}

useDialog({
  open: () => showExportModal.value,
  dialogRef: exportDialogRef,
  onClose: closeExportModal,
});

const calendarWeeks = computed(() => {
  const now = new Date(currentTime());
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);

  const completionCounts: Record<string, number> = {};
  for (const c of habitsStore.completions) {
    const key = formatDayKey(c.completedAt);
    completionCounts[key] = (completionCounts[key] || 0) + 1;
  }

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
      completions: completionCounts[key] || 0,
    };
  }));
});

const recentCompletions = computed(() => {
  return [...completionsInPeriod.value]
    .sort((a, b) => b.completedAt - a.completedAt)
    .slice(0, 50)
    .map(c => {
      const meta = getCompletionMeta(c, habitsStore.habits);
      return {
        ...c,
        habit: {
          name: meta.name,
          difficulty: meta.difficulty,
          stat: meta.stat,
        },
      };
    });
});

const STAT_COLORS: Record<string, string> = {
  STR: '#ef4444',
  AGI: '#22c55e',
  INT: '#3b82f6',
  VIT: '#f59e0b',
  SENSE: '#a855f7',
};

const STAT_ICONS: Record<string, string> = {
  STR: '💪',
  AGI: '⚡',
  INT: '🧠',
  VIT: '❤️',
  SENSE: '👁️',
};
</script>

<template>
  <div class="min-h-screen bg-hunter-bg text-hunter-text font-sans">
    <div class="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%233b82f6\' fill-opacity=\'0.02\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-50" />
    </div>
    
    <div class="relative max-w-6xl mx-auto px-4 py-6 pb-safe space-y-6">
      <!-- Header -->
      <header class="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 class="font-cinzel text-3xl sm:text-4xl text-hunter-gold tracking-tighter">Analytics</h1>
          <p class="text-hunter-textMuted font-mono text-sm mt-1">Your hunter performance metrics</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <Button variant="primary" @click="generateWeeklyReport">
            <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V17a2 2 0 01-2 2h-5.414a1 1 0 01-.707-.293l-5.414-5.414a1 1 0 01-.293-.707z" />
            </svg>
            Weekly Report
          </Button>
          <Button variant="gold" @click="handleExport">
            <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Export JSON
          </Button>
          <Button variant="secondary" @click="exportCSV">
            <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m-3 3H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V17a2 2 0 01-2 2h-5.414a1 1 0 00-.707-.293l-3.707 3.707a1 1 0 01-1.414 0z" />
            </svg>
            Export CSV
          </Button>
        </div>
      </header>

      <!-- Period & Stat Filters -->
      <Card padding="md" class="border-hunter-border/50">
        <div class="flex flex-wrap gap-4">
          <div class="flex items-center gap-2 flex-1 min-w-[200px]">
            <label for="analytics-period" class="text-xs font-mono text-hunter-textMuted uppercase tracking-wider mr-2">Period:</label>
            <select
              id="analytics-period"
              v-model="selectedPeriod"
              class="flex-1 min-h-[44px] bg-hunter-bg border border-hunter-border rounded-lg px-3 py-2 text-sm font-mono text-hunter-text focus:outline-none focus:ring-2 focus:ring-hunter-primary/50"
            >
              <option v-for="opt in periodOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
          </div>
          <div class="flex items-center gap-2 flex-1 min-w-[200px]">
            <label for="analytics-stat" class="text-xs font-mono text-hunter-textMuted uppercase tracking-wider mr-2">Stat:</label>
            <select
              id="analytics-stat"
              v-model="selectedStat"
              class="flex-1 min-h-[44px] bg-hunter-bg border border-hunter-border rounded-lg px-3 py-2 text-sm font-mono text-hunter-text focus:outline-none focus:ring-2 focus:ring-hunter-primary/50"
            >
              <option v-for="opt in statOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
          </div>
        </div>
      </Card>

      <!-- Summary Cards -->
      <div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
        <Card variant="glow" padding="lg" class="text-center">
          <p class="font-cinzel text-hunter-gold text-3xl">{{ totalXpInPeriod.toLocaleString() }}</p>
          <p class="text-hunter-textMuted text-xs font-mono">Total XP</p>
        </Card>
        <Card variant="glow" padding="lg" class="text-center">
          <p class="font-cinzel text-hunter-gold text-3xl">{{ completionsInPeriod.length }}</p>
          <p class="text-hunter-textMuted text-xs font-mono">Quests Completed</p>
        </Card>
        <Card variant="glow" padding="lg" class="text-center">
          <p class="font-cinzel text-hunter-gold text-3xl">{{ currentStreak }}</p>
          <p class="text-hunter-textMuted text-xs font-mono">Current Streak</p>
        </Card>
        <Card variant="glow" padding="lg" class="text-center">
          <p class="font-cinzel text-hunter-gold text-3xl">{{ longestStreak }}</p>
          <p class="text-hunter-textMuted text-xs font-mono">Longest Streak</p>
        </Card>
        <Card variant="glow" padding="lg" class="text-center">
          <p class="font-cinzel text-hunter-gold text-3xl">{{ avgXpPerDay.toLocaleString() }}</p>
          <p class="text-hunter-textMuted text-xs font-mono">Avg XP/Day</p>
        </Card>
        <Card variant="glow" padding="lg" class="text-center">
          <p class="font-cinzel text-hunter-gold text-3xl" :class="xpVelocity.change >= 0 ? 'text-hunter-primary' : 'text-hunter-red'">
            {{ xpVelocity.thisWeek.toLocaleString() }}
          </p>
          <p class="text-hunter-textMuted text-xs font-mono">This Week XP</p>
        </Card>
      </div>

      <!-- XP Velocity & Trend -->
      <div class="grid lg:grid-cols-2 gap-6">
        <Card variant="glow" padding="lg">
          <h3 class="font-cinzel text-hunter-gold text-lg mb-4">XP Velocity (Weekly)</h3>
          <div class="space-y-4">
            <div>
              <div class="flex justify-between text-sm mb-2">
                <span class="text-hunter-textMuted">Last Week</span>
                <span class="font-mono">{{ xpVelocity.lastWeek.toLocaleString() }} XP</span>
              </div>
              <div
                class="h-3 bg-hunter-bg border border-hunter-border rounded-full overflow-hidden"
                role="progressbar"
                aria-label="Last week XP share"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-valuenow="Math.round((xpVelocity.lastWeek / (xpVelocity.thisWeek + xpVelocity.lastWeek || 1)) * 100)"
              >
                <div
                  class="h-full rounded-full bg-hunter-textMuted/30 transition-all duration-1000"
                  :style="{ width: `${Math.max(5, (xpVelocity.lastWeek / (xpVelocity.thisWeek + xpVelocity.lastWeek || 1)) * 100)}%` }"
                />
              </div>
            </div>
            <div>
              <div class="flex justify-between text-sm mb-2">
                <span class="text-hunter-textMuted">This Week</span>
                <span class="font-mono text-hunter-primary">{{ xpVelocity.thisWeek.toLocaleString() }} XP</span>
              </div>
              <div
                class="h-3 bg-hunter-bg border border-hunter-border rounded-full overflow-hidden"
                role="progressbar"
                aria-label="This week XP share"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-valuenow="Math.round((xpVelocity.thisWeek / (xpVelocity.thisWeek + xpVelocity.lastWeek || 1)) * 100)"
              >
                <div
                  class="h-full rounded-full bg-gradient-to-r from-hunter-primary to-hunter-primaryGlow transition-all duration-1000 shadow-glow-blue"
                  :style="{ width: `${Math.max(5, (xpVelocity.thisWeek / (xpVelocity.thisWeek + xpVelocity.lastWeek || 1)) * 100)}%` }"
                />
              </div>
            </div>
            <div class="pt-4 border-t border-hunter-border/30">
              <p class="font-mono text-sm" :class="xpVelocity.change >= 0 ? 'text-hunter-primary' : 'text-hunter-red'">
                {{ xpVelocity.change >= 0 ? '+' : '' }}{{ xpVelocity.change.toLocaleString() }} XP vs last week
              </p>
            </div>
          </div>
        </Card>

        <Card variant="glow" padding="lg">
          <h3 class="font-cinzel text-hunter-gold text-lg mb-4">XP by Stat</h3>
          <div class="space-y-3">
            <div v-for="stat in ['STR', 'AGI', 'INT', 'VIT', 'SENSE']" :key="stat" class="bg-hunter-bg border border-hunter-border/50 rounded-xl p-4">
              <StatBar
                :stat="stat"
                :value="xpByStat[stat]"
                :max="Math.max(...Object.values(xpByStat), 1)"
                :showLabel="true"
                :showValue="true"
                size="md"
              />
            </div>
          </div>
        </Card>
      </div>

      <!-- Quest Difficulty Breakdown -->
      <Card variant="glow" padding="lg">
        <h3 class="font-cinzel text-hunter-gold text-lg mb-4">Quest Difficulty Breakdown</h3>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div v-for="diff in difficulties" :key="diff" class="text-center p-4 bg-hunter-bg border border-hunter-border/50 rounded-xl">
            <p class="font-cinzel text-3xl" :style="{ color: getDifficultyColorTemplate(diff) }">{{ questsByDifficulty[diff] || 0 }}</p>
            <p class="text-xs font-mono text-hunter-textMuted uppercase tracking-wider">{{ diff }}</p>
          </div>
        </div>
      </Card>

      <!-- Calendar Heatmap -->
      <Card variant="glow" padding="lg">
        <h3 class="font-cinzel text-hunter-gold text-lg mb-4">Activity Calendar</h3>
        <p class="text-hunter-textMuted text-sm mb-4">Green intensity = completions per day</p>
        <div class="overflow-x-auto">
          <table class="w-full border-collapse">
            <caption class="sr-only">Monthly quest activity calendar</caption>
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
                      day.completions > 0 ? 'bg-hunter-primary' : 'bg-hunter-border/30',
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

      <!-- Completions List -->
      <Card variant="glow" padding="lg">
        <h3 class="font-cinzel text-hunter-gold text-lg mb-4">Recent Completions</h3>
        <div v-if="recentCompletions.length === 0" class="text-center py-8 text-hunter-textMuted">
          No completions in this period
        </div>
        <div v-else class="space-y-2 max-h-96 overflow-y-auto">
          <div
            v-for="c in recentCompletions"
            :key="c.id"
            class="flex items-center justify-between p-3 bg-hunter-bg border border-hunter-border/50 rounded-lg hover:border-hunter-primary/50 transition-colors"
          >
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-lg flex items-center justify-center text-lg"
                aria-hidden="true"
                :style="{ background: `linear-gradient(135deg, ${STAT_COLORS[c.habit?.stat as keyof typeof STAT_COLORS] || '#a855f7'}30, ${STAT_COLORS[c.habit?.stat as keyof typeof STAT_COLORS] || '#a855f7'}10)`, color: STAT_COLORS[c.habit?.stat as keyof typeof STAT_COLORS] || '#a855f7' }">
                {{ STAT_ICONS[c.habit?.stat as keyof typeof STAT_ICONS] || '❓' }}
              </div>
              <div>
                <p class="font-cinzel text-hunter-text truncate max-w-[200px]">{{ c.habit?.name || 'Unknown Quest' }}</p>
                <p class="text-xs font-mono text-hunter-textMuted">
                  {{ formatDate(c.completedAt) }} • {{ c.xpGained }} XP • Streak: {{ c.streakAtCompletion }}
                </p>
              </div>
            </div>
            <div class="flex items-center gap-2 text-xs font-mono text-hunter-textMuted">
              <span class="px-2 py-0.5 rounded-full border" :style="{ background: `${getDifficultyColorTemplate(c.habit?.difficulty)}30`, color: getDifficultyColorTemplate(c.habit?.difficulty), borderColor: getDifficultyColorTemplate(c.habit?.difficulty) }">
                {{ c.habit?.difficulty }}
              </span>
              <span class="px-2 py-0.5 rounded-full bg-hunter-bg border border-hunter-border/50">+{{ c.xpGained }} XP</span>
            </div>
          </div>
        </div>
      </Card>
    </div>

    <!-- Export Dialog -->
    <Transition name="modal-fade">
      <div v-if="showExportModal" class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div class="absolute inset-0 bg-black/70 backdrop-blur-sm" aria-hidden="true" @click="closeExportModal" />
        <div
          ref="exportDialogRef"
          role="dialog"
          aria-modal="true"
          aria-labelledby="analytics-export-title"
          tabindex="-1"
          class="relative w-full max-w-2xl max-h-[90vh] bg-hunter-card border border-hunter-border rounded-2xl p-4 sm:p-6 overflow-hidden animate-modal-in"
        >
          <div class="flex items-center justify-between gap-3 mb-4">
            <h2 id="analytics-export-title" class="font-cinzel text-hunter-gold text-xl">Export Analytics</h2>
            <Button variant="ghost" size="sm" @click="closeExportModal" aria-label="Close export dialog">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </Button>
          </div>
          <textarea
            v-model="exportData"
            readonly
            aria-label="Exported analytics JSON"
            class="w-full h-72 sm:h-96 bg-hunter-bg border border-hunter-border rounded-lg p-4 font-mono text-xs text-hunter-text resize-none"
          />
          <div class="flex gap-3 mt-4">
            <Button variant="primary" class="flex-1" @click="downloadExport" data-autofocus>
              <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Download JSON
            </Button>
            <Button variant="secondary" class="flex-1" @click="closeExportModal">Close</Button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>