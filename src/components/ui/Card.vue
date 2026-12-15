<script setup lang="ts">
import { computed } from 'vue';

interface Props {
  variant?: 'default' | 'glow' | 'gold' | 'red';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  class?: string;
  hover?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'default',
  padding: 'md',
  hover: false,
});

const baseClasses = 'bg-hunter-card border border-hunter-border rounded-xl transition-all duration-300';

const variantClasses = computed(() => {
  switch (props.variant) {
    case 'glow':
      return 'shadow-glow-blue border-hunter-primary/30 hover:shadow-glow-blue hover:border-hunter-primary/50';
    case 'gold':
      return 'shadow-glow-gold border-hunter-gold/30 hover:shadow-glow-gold hover:border-hunter-gold/50';
    case 'red':
      return 'shadow-glow-red border-hunter-red/30 hover:shadow-glow-red hover:border-hunter-red/50';
    default:
      return 'hover:border-hunter-border/50';
  }
});

const paddingClasses = computed(() => {
  switch (props.padding) {
    case 'none': return '';
    case 'sm': return 'p-3';
    case 'md': return 'p-5';
    case 'lg': return 'p-6';
  }
});

const hoverClasses = computed(() => props.hover ? 'hover:scale-[1.02] cursor-pointer' : '');
</script>

<template>
  <div
    :class="[baseClasses, variantClasses, paddingClasses, hoverClasses, props.class]"
  >
    <slot />
  </div>
</template>