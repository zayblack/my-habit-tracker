<script setup lang="ts">
import { computed } from 'vue';
import type { QuestDifficulty } from '../../types';
import { DIFFICULTY_COLORS } from '../../types';

interface Props {
  difficulty: QuestDifficulty;
  size?: 'sm' | 'md' | 'lg';
  showXp?: boolean;
  xp?: number;
}

const props = withDefaults(defineProps<Props>(), {
  size: 'md',
  showXp: false,
});

const difficultyLabels: Record<QuestDifficulty, string> = {
  Easy: 'EASY',
  Normal: 'NORMAL',
  Hard: 'HARD',
  'S-Rank': 'S-RANK',
};

const difficultyIcons: Record<QuestDifficulty, string> = {
  Easy: '▼',
  Normal: '◆',
  Hard: '▲',
  'S-Rank': '★',
};

const sizeClasses = computed(() => {
  switch (props.size) {
    case 'sm': return 'px-2 py-0.5 text-xs gap-1';
    case 'md': return 'px-2.5 py-1 text-xs gap-1.5';
    case 'lg': return 'px-3 py-1.5 text-sm gap-2';
  }
});

const color = computed(() => DIFFICULTY_COLORS[props.difficulty]);
</script>

<template>
  <div
    class="inline-flex items-center justify-center font-mono uppercase tracking-wider border rounded-full transition-all duration-300"
    :class="sizeClasses"
    :style="{
      borderColor: color,
      background: `linear-gradient(135deg, ${color}20, ${color}10)`,
      color: color,
    }"
  >
    <span aria-hidden="true" :style="{ color }">{{ difficultyIcons[difficulty] }}</span>
    <span>{{ difficultyLabels[difficulty] }}</span>
    <span v-if="showXp && xp" class="font-cinzel text-hunter-gold" :style="{ color: '#ffd700' }">+{{ xp }} XP</span>
  </div>
</template>