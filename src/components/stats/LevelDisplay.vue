<script setup lang="ts">
import { computed } from 'vue';
import { useHunterStore } from '../../stores/hunter';
import RankBadge from '../ui/RankBadge.vue';
import type { HunterRank } from '../../types';

const hunterStore = useHunterStore();

const rankOrder: HunterRank[] = ['E', 'D', 'C', 'B', 'A', 'S'];
const currentRankIndex = computed(() => rankOrder.indexOf(hunterStore.state.rank));
const nextRank = computed(() => rankOrder[currentRankIndex.value + 1] || 'S');
const isMaxRank = computed(() => hunterStore.state.rank === 'S');
</script>

<template>
  <div class="relative">
    <!-- Main Level Display -->
    <div class="text-center mb-6">
      <div class="flex items-baseline justify-center gap-2 mb-2">
        <span class="text-6xl font-cinzel text-hunter-gold font-bold">{{ hunterStore.state.level }}</span>
        <RankBadge :rank="hunterStore.state.rank" size="lg" />
      </div>
      
      <div class="flex items-center justify-center gap-4 text-hunter-textMuted font-mono text-sm">
        <span>Total XP: {{ hunterStore.formattedTotalXp }}</span>
        <span class="hidden sm:inline">•</span>
        <span>Stat Points: {{ hunterStore.state.statPoints }}</span>
      </div>
    </div>
    
    <!-- XP Progress Bar -->
    <div class="mb-6">
      <div class="flex items-center justify-between mb-2">
        <span class="text-xs font-mono text-hunter-textMuted uppercase tracking-wider">XP to Next Level</span>
        <div class="flex items-center gap-1.5">
          <span class="text-sm font-cinzel text-hunter-primary tabular-nums">{{ hunterStore.formattedXp }}</span>
          <span class="text-hunter-textMuted/60 font-mono">/</span>
          <span class="text-sm font-mono text-hunter-textMuted tabular-nums">{{ hunterStore.formattedNextLevelXp }}</span>
        </div>
      </div>
      <div
        class="relative h-3 bg-hunter-bg border border-hunter-border rounded-full overflow-hidden"
        role="progressbar"
        aria-label="XP progress to next level"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="Math.round(hunterStore.xpProgress * 100)"
      >
        <div
          class="absolute top-0 left-0 h-full rounded-full bg-gradient-to-r from-hunter-primary to-hunter-primaryGlow transition-all duration-1000 ease-out shadow-glow-blue"
          :style="{ width: `${hunterStore.xpProgress * 100}%` }"
        />
      </div>
    </div>
    
    <!-- Rank Progress -->
    <div v-if="!isMaxRank" class="mb-6">
      <div class="flex items-center justify-between mb-2">
        <span class="text-xs font-mono text-hunter-textMuted uppercase tracking-wider">Progress to {{ nextRank }}-Rank</span>
        <div class="flex items-center gap-1.5">
          <span class="text-sm font-cinzel text-hunter-gold tabular-nums">{{ hunterStore.rankProgress.current.toLocaleString() }}</span>
          <span class="text-hunter-textMuted/60 font-mono">/</span>
          <span class="text-sm font-mono text-hunter-textMuted tabular-nums">{{ hunterStore.rankProgress.next.toLocaleString() }}</span>
        </div>
      </div>
      <div
        class="relative h-2 bg-hunter-bg border border-hunter-border rounded-full overflow-hidden"
        role="progressbar"
        :aria-label="`Progress to ${nextRank}-Rank`"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="Math.round(hunterStore.rankProgress.progress * 100)"
      >
        <div
          class="absolute top-0 left-0 h-full rounded-full bg-gradient-to-r from-hunter-gold to-hunter-goldGlow transition-all duration-1000 ease-out shadow-glow-gold"
          :style="{ width: `${hunterStore.rankProgress.progress * 100}%` }"
        />
      </div>
    </div>
    
    <div v-else class="text-center text-hunter-gold font-cinzel animate-pulse-glow">
      MAXIMUM RANK ACHIEVED
    </div>
  </div>
</template>