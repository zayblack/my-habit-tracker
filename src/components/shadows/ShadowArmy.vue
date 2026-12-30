<script setup lang="ts">
import { computed } from 'vue';
import { useShadowsStore } from '../../stores/shadows';
import ShadowCard from './ShadowCard.vue';
import Card from '../ui/Card.vue';
import RankBadge from '../ui/RankBadge.vue';
import type { HunterRank, Shadow, StatType } from '../../types';
import { STAT_LABELS } from '../../types';

const shadowsStore = useShadowsStore();

const rankOrder: HunterRank[] = ['S', 'A', 'B', 'C', 'D', 'E'];

const groupedShadows = computed(() => {
  const grouped: Record<HunterRank, Shadow[]> = {
    E: [], D: [], C: [], B: [], A: [], S: [],
  };
  for (const shadow of shadowsStore.shadows) {
    grouped[shadow.rank].push(shadow);
  }
  return grouped;
});

function getShadowsForRank(rank: HunterRank): Shadow[] {
  return groupedShadows.value[rank] || [];
}

const hasShadows = computed(() => shadowsStore.shadows.length > 0);

const activeBonuses = computed(() => {
  const bonuses = shadowsStore.statXpBonuses;
  return (Object.keys(bonuses) as StatType[])
    .filter(stat => bonuses[stat] > 0)
    .map(stat => ({ stat, label: STAT_LABELS[stat], percent: bonuses[stat] }));
});
</script>

<template>
  <div class="space-y-6">
    <!-- Summary -->
    <Card padding="md" class="text-center">
      <div class="flex items-center justify-center gap-4 mb-4 flex-wrap">
        <RankBadge :rank="shadowsStore.highestRankShadow?.rank || 'E'" size="xl" />
        <div>
          <p class="font-cinzel text-hunter-gold text-2xl">{{ shadowsStore.totalShadows }}</p>
          <p class="text-hunter-textMuted font-mono text-sm">Shadows in Army</p>
        </div>
      </div>
      
      <div class="flex items-center justify-center gap-6 text-sm font-mono text-hunter-textMuted flex-wrap">
        <span>Strongest: {{ shadowsStore.highestRankShadow?.habitName || 'None' }}</span>
        <span aria-hidden="true">•</span>
        <span>{{ shadowsStore.shadows.reduce((sum, s) => sum + s.level, 0) }} Total Levels</span>
      </div>

      <div v-if="activeBonuses.length > 0" class="mt-4 pt-4 border-t border-hunter-border/30">
        <p class="text-xs font-mono text-hunter-textMuted uppercase tracking-wider mb-2">Army XP Bonuses</p>
        <div class="flex items-center justify-center gap-2 flex-wrap">
          <span
            v-for="bonus in activeBonuses"
            :key="bonus.stat"
            class="px-2.5 py-1 text-xs font-mono rounded-full bg-hunter-gold/10 border border-hunter-gold/40 text-hunter-gold"
          >
            +{{ bonus.percent }}% {{ bonus.label }} XP
          </span>
        </div>
      </div>
    </Card>
    
    <!-- Shadows by Rank -->
    <div v-if="hasShadows" class="space-y-6">
      <div v-for="rank in rankOrder" :key="rank">
        <div v-if="getShadowsForRank(rank).length > 0" class="space-y-4">
          <div class="flex items-center justify-between mb-4">
            <RankBadge :rank="rank" size="md" />
            <span class="text-hunter-textMuted font-mono text-sm">{{ getShadowsForRank(rank).length }} shadow(s)</span>
          </div>
          
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            <ShadowCard v-for="shadow in getShadowsForRank(rank)" :key="shadow.id" :shadow="shadow" />
          </div>
        </div>
      </div>
    </div>
    
    <!-- Empty State -->
    <div v-else class="text-center py-12">
      <div class="text-6xl mb-4" aria-hidden="true">👻</div>
      <h3 class="font-cinzel text-hunter-gold text-xl mb-2">No Shadows Yet</h3>
      <p class="text-hunter-textMuted mb-6 max-w-md mx-auto">
        Complete a habit quest for 7 consecutive days to extract its shadow into your army.
        Shadows grow stronger as you maintain your streaks.
      </p>
      <p class="text-hunter-textMuted/50 text-sm font-mono">
        "Arise." — Shadow Monarch
      </p>
    </div>
  </div>
</template>