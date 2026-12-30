<script setup lang="ts">
import { computed } from 'vue';
import { SHADOW_MAX_LEVEL, useShadowsStore } from '../stores/shadows';
import { useHabitsStore } from '../stores/habits';
import ShadowArmy from '../components/shadows/ShadowArmy.vue';
import Card from '../components/ui/Card.vue';
import Button from '../components/ui/Button.vue';
import RankBadge from '../components/ui/RankBadge.vue';
import { STAT_COLORS, STAT_ICONS } from '../types';
import { getStreakUnit } from '../utils/schedule';

const shadowsStore = useShadowsStore();
const habitsStore = useHabitsStore();

// Only unshadowed, non-released quests with an active 7+ day streak are offered for extraction.
// Actual extraction happens on explicit user action (here or on the 7-day completion milestone).
const extractableHabits = computed(() => {
  return habitsStore.habits.filter(habit => shadowsStore.canExtract(habit));
});

function extractAll() {
  for (const habit of extractableHabits.value) {
    shadowsStore.extractShadow(habit);
  }
  // Persistence is handled by the app-level debounced autosave
}

function extractionLevel(streak: number): number {
  return Math.min(SHADOW_MAX_LEVEL, Math.max(1, Math.floor(streak / 7)));
}
</script>

<template>
  <div class="min-h-screen bg-hunter-bg text-hunter-text font-sans">
    <div class="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23dc143c\' fill-opacity=\'0.02\'%3E%3Cpath d=\'M30 0l6 10h10l-8 6 2 10-8-6-8 6 2-10-8-6h10z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-50" />
      <div class="absolute inset-0 bg-gradient-to-b from-hunter-bg via-hunter-bg/50 to-transparent" />
    </div>
    
    <div class="relative max-w-4xl mx-auto px-4 py-6 pb-safe space-y-6">
      <!-- Header -->
      <header class="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 class="font-cinzel text-3xl sm:text-4xl text-hunter-red tracking-tighter">Shadow Army</h1>
          <p class="text-hunter-textMuted font-mono text-sm mt-1">Extracted shadows from completed quests</p>
        </div>
        <RankBadge v-if="shadowsStore.highestRankShadow" :rank="shadowsStore.highestRankShadow.rank" size="lg" />
      </header>
      
      <!-- Extractable Shadows -->
      <Card v-if="extractableHabits.length > 0" variant="red" padding="lg" class="animate-pulse-glow">
        <div class="flex items-center justify-between flex-wrap gap-4 mb-4">
          <div>
            <h2 class="font-cinzel text-hunter-red text-xl mb-1">Shadows Ready for Extraction</h2>
            <p class="text-hunter-textMuted font-mono text-sm">{{ extractableHabits.length }} quest(s) have reached 7+ streaks</p>
          </div>
          <Button variant="danger" size="lg" @click="extractAll">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Extract All ({{ extractableHabits.length }})
          </Button>
        </div>
        
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div 
            v-for="habit in extractableHabits" 
            :key="habit.id"
            class="p-3 bg-hunter-bg border border-hunter-border/50 rounded-xl flex items-center gap-3"
          >
            <div class="w-10 h-10 rounded-lg flex items-center justify-center text-lg" aria-hidden="true" :style="{ background: `linear-gradient(135deg, ${STAT_COLORS[habit.stat]}30, ${STAT_COLORS[habit.stat]}10)`, color: STAT_COLORS[habit.stat] }">
              {{ STAT_ICONS[habit.stat] }}
            </div>
            <div class="flex-1 min-w-0">
              <p class="font-cinzel text-hunter-text truncate">{{ habit.name }}</p>
              <p class="text-xs font-mono text-hunter-textMuted">{{ habit.currentStreak }} {{ getStreakUnit(habit.frequency, habit.currentStreak) }} streak • {{ habit.completions.length }} completions</p>
            </div>
            <span class="text-xs font-mono text-hunter-gold">LV. {{ extractionLevel(habit.currentStreak) }}</span>
          </div>
        </div>
      </Card>
      
      <!-- Shadow Army -->
      <ShadowArmy />
      
      <!-- Info Card -->
      <Card padding="lg" class="border-hunter-border/50">
        <h3 class="font-cinzel text-hunter-gold text-lg mb-4">About Shadow Extraction</h3>
        <div class="space-y-3 text-hunter-textMuted text-sm">
          <div class="flex items-start gap-3">
            <span class="flex-shrink-0 w-6 h-6 rounded-full bg-hunter-red/20 text-hunter-red flex items-center justify-center text-xs font-bold">1</span>
            <div>
              <p class="font-mono text-hunter-text mb-1">Maintain a 7-streak</p>
              <p>Complete a quest every day for 7 consecutive days to unlock shadow extraction.</p>
            </div>
          </div>
          
          <div class="flex items-start gap-3">
            <span class="flex-shrink-0 w-6 h-6 rounded-full bg-hunter-red/20 text-hunter-red flex items-center justify-center text-xs font-bold">2</span>
            <div>
              <p class="font-mono text-hunter-text mb-1">Extract the shadow</p>
              <p>The quest's essence becomes a shadow soldier in your army, retaining its stat affinity.</p>
            </div>
          </div>
          
          <div class="flex items-start gap-3">
            <span class="flex-shrink-0 w-6 h-6 rounded-full bg-hunter-red/20 text-hunter-red flex items-center justify-center text-xs font-bold">3</span>
            <div>
              <p class="font-mono text-hunter-text mb-1">Strengthen your army</p>
              <p>Shadows level up every 7 days of continued streaks, and each level grants +2% XP to quests of its stat (up to +20% per shadow). Spend stat points to Strengthen a shadow further.</p>
            </div>
          </div>
          
          <div class="flex items-start gap-3">
            <span class="flex-shrink-0 w-6 h-6 rounded-full bg-hunter-red/20 text-hunter-red flex items-center justify-center text-xs font-bold">4</span>
            <div>
              <p class="font-mono text-hunter-text mb-1">S-Rank shadows</p>
              <p>Reach 500+ completions on a single quest to awaken an S-Rank shadow - the pinnacle of power.</p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  </div>
</template>