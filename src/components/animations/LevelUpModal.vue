<script setup lang="ts">
import { computed } from 'vue';
import type { LevelUpAnimation } from '../../composables/useAnimations';
import RankBadge from '../ui/RankBadge.vue';

const props = defineProps<{
  modelValue: LevelUpAnimation;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: LevelUpAnimation];
}>();

const rankColors: Record<string, string> = {
  E: '#64748b', D: '#22c55e', C: '#00d4ff', B: '#a855f7', A: '#f59e0b', S: '#dc143c'
};

const isRankUp = computed(() => props.modelValue.type === 'rank');
const currentRank = computed(() => props.modelValue.rank || 'E');
const nextRank = computed(() => {
  const ranks = ['E', 'D', 'C', 'B', 'A', 'S'];
  const idx = ranks.indexOf(currentRank.value);
  return ranks[Math.min(idx + 1, ranks.length - 1)];
});

const getRankProgress = computed(() => {
  // Simplified - would need actual XP data from hunter store
  return Math.min(100, (props.modelValue.level % 10) * 10);
});

function closeModal() {
  emit('update:modelValue', { ...props.modelValue, show: false });
}
</script>

<template>
  <Transition name="levelup-overlay">
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div v-if="props.modelValue.show">
        <!-- Background overlay -->
        <div class="absolute inset-0 bg-black/80 backdrop-blur-sm" @click="closeModal" />
        
        <!-- Level Up Card -->
        <div class="relative w-full max-w-md bg-hunter-card border-2 rounded-2xl shadow-2xl overflow-hidden animate-levelup" 
             :style="{ borderColor: rankColors[currentRank], background: `linear-gradient(135deg, ${rankColors[currentRank]}10, #0a0f1a)` }"
             @click.stop>
        
          <!-- Top decoration -->
          <div class="absolute top-0 left-0 right-0 h-2" 
               :style="{ background: `linear-gradient(90deg, ${rankColors[currentRank]}, ${rankColors[currentRank]}80)` }" />
        
          <!-- Particle effects -->
          <div class="absolute inset-0 overflow-hidden pointer-events-none">
            <div v-for="i in 12" :key="i" 
                 class="absolute w-2 h-2 rounded-full"
                 :style="{
                   left: `${10 + Math.random() * 80}%`,
                   top: `${10 + Math.random() * 80}%`,
                   background: rankColors[currentRank],
                   animation: `float ${2 + Math.random() * 2}s ease-in-out infinite`,
                   animationDelay: `${Math.random() * 2}s`,
                   opacity: 0.6
                 }" />
          </div>
          
          <div class="relative p-8 text-center">
            <!-- Close button -->
            <button 
              @click="closeModal"
              class="absolute top-4 right-4 p-2 min-w-[44px] min-h-[44px] rounded-lg bg-hunter-bg/50 hover:bg-hunter-bg text-hunter-textMuted hover:text-hunter-text transition-colors flex items-center justify-center"
              aria-label="Close"
            >
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            
            <!-- Level/Rank Display -->
            <div class="mb-6">
              <div class="flex items-center justify-center gap-3 mb-4">
                <div class="w-16 h-16 rounded-full flex items-center justify-center text-4xl"
                     :style="{ background: `linear-gradient(135deg, ${rankColors[currentRank]}30, ${rankColors[currentRank]}10)`, color: rankColors[currentRank] }">
                  {{ isRankUp ? '★' : '◆' }}
                </div>
              </div>
              
              <h2 class="font-cinzel text-4xl mb-2" :style="{ color: rankColors[currentRank] }">
                {{ isRankUp ? 'RANK UP!' : 'LEVEL UP!' }}
              </h2>
              
              <div class="flex items-center justify-center gap-4 mb-6">
                <div class="text-center">
                  <p class="font-cinzel text-5xl font-bold text-hunter-gold">{{ props.modelValue.level }}</p>
                  <p class="text-xs font-mono text-hunter-textMuted uppercase tracking-wider">LEVEL</p>
                </div>
                
                <div v-if="isRankUp" class="text-center">
                  <RankBadge :rank="props.modelValue.rank as any" size="xl" />
                </div>
              </div>
              
              <div v-if="(props.modelValue.statPoints || 0) > 0" class="flex items-center justify-center gap-2 text-hunter-gold animate-pulse-gentle">
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span class="font-mono">{{ props.modelValue.statPoints }} Stat Points Gained!</span>
              </div>
            </div>
            
            <!-- Rank Progress Bar (if not S-Rank) -->
            <div v-if="!isRankUp && currentRank !== 'S'" class="mb-6 p-4 bg-hunter-bg border border-hunter-border/50 rounded-xl">
              <div class="flex items-center justify-between mb-2">
                <span class="text-xs font-mono text-hunter-textMuted uppercase tracking-wider">Progress to {{ nextRank }}-Rank</span>
                <span class="text-xs font-mono text-hunter-gold">{{ getRankProgress }}%</span>
              </div>
              <div class="h-2 bg-hunter-bg border border-hunter-border rounded-full overflow-hidden">
                <div class="h-full rounded-full transition-all duration-1000 ease-out shadow-glow-gold"
                     :style="{ 
                  width: getRankProgress + '%',
                  background: `linear-gradient(90deg, ${rankColors[currentRank]}, ${rankColors[nextRank]})`
                }" />
              </div>
            </div>
            
            <!-- Continue Button -->
            <button 
              @click="closeModal"
              class="w-full px-8 py-4 text-base font-mono rounded-xl transition-all duration-200 flex items-center justify-center gap-3 min-h-[56px]"
              :style="{
                background: `linear-gradient(135deg, ${rankColors[currentRank]}, ${rankColors[currentRank]}dd)`,
                color: '#0a0f1a',
                boxShadow: `0 0 20px ${rankColors[currentRank]}80`
              }"
            >
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 5l7 7-7 7M5 5l7 7-7 7" />
              </svg>
              <span>Continue</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.levelup-overlay-enter-active,
.levelup-overlay-leave-active {
  transition: all 0.3s ease-out;
}
.levelup-overlay-enter-from,
.levelup-overlay-leave-to {
  opacity: 0;
}
.levelup-overlay-enter-from .animate-levelup,
.levelup-overlay-leave-to .animate-levelup {
  transform: scale(0.9);
  opacity: 0;
}
</style>