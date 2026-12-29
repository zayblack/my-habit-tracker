<script setup lang="ts">
import { computed } from 'vue';
import { useHunterStore } from '../../stores/hunter';
import StatBar from '../ui/StatBar.vue';
import Button from '../ui/Button.vue';
import type { StatType } from '../../types';

const hunterStore = useHunterStore();

const stats: StatType[] = ['STR', 'AGI', 'INT', 'VIT', 'SENSE'];

function allocatePoint(stat: StatType) {
  hunterStore.allocateStatPoint(stat);
}

const totalAllocated = computed(() => hunterStore.totalStatPoints);
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <h3 class="font-cinzel text-hunter-gold text-lg">Hunter Stats</h3>
      <div v-if="hunterStore.state.statPoints > 0" class="flex items-center gap-2 text-hunter-gold font-mono text-sm animate-pulse">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>{{ hunterStore.state.statPoints }} unallocated point(s)</span>
      </div>
    </div>
    
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      <div v-for="stat in stats" :key="stat" class="bg-hunter-card/50 border border-hunter-border/50 rounded-xl p-4">
        <StatBar
          :stat="stat"
          :value="hunterStore.state.stats[stat]"
          :max="100"
          :showLabel="true"
          :showValue="true"
          size="md"
        />
        
        <Button
          v-if="hunterStore.state.statPoints > 0"
          size="sm"
          variant="ghost"
          class="w-full mt-3 text-hunter-gold hover:text-hunter-gold hover:bg-hunter-gold/10"
          @click="allocatePoint(stat)"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          Allocate {{ stat }}
        </Button>
        
        <div v-else class="mt-3 text-center text-hunter-textMuted text-xs font-mono">
          Level up to earn stat points
        </div>
      </div>
    </div>
    
    <!-- Total Stats Summary -->
    <div class="mt-6 p-4 bg-hunter-card/50 border border-hunter-border/50 rounded-xl">
      <div class="flex items-center justify-between">
        <span class="font-cinzel text-hunter-gold">Total Stat Points</span>
        <span class="font-mono text-2xl text-hunter-primary">{{ totalAllocated }}</span>
      </div>
      <div
        class="mt-2 h-2 bg-hunter-bg border border-hunter-border rounded-full overflow-hidden"
        role="progressbar"
        aria-label="Total stat points progress"
        aria-valuemin="0"
        aria-valuemax="500"
        :aria-valuenow="Math.min(totalAllocated, 500)"
      >
        <div
          class="h-full rounded-full bg-gradient-to-r from-hunter-primary via-hunter-gold to-hunter-red transition-all duration-1000"
          :style="{ width: `${Math.min(totalAllocated / 500, 1) * 100}%` }"
        />
      </div>
    </div>
  </div>
</template>