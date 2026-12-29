<script setup lang="ts">
import { computed } from 'vue';

interface Props {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'gold';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  type?: 'button' | 'submit' | 'reset';
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'primary',
  size: 'md',
  disabled: false,
  loading: false,
  type: 'button',
});

const emit = defineEmits<{
  click: [event: MouseEvent];
}>();

const baseClasses = 'inline-flex items-center justify-center font-mono transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-hunter-bg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer select-none';

const variantClasses = computed(() => {
  switch (props.variant) {
    case 'primary':
      return 'bg-hunter-primary text-hunter-bg hover:bg-hunter-primaryGlow shadow-glow-blue';
    case 'secondary':
      return 'bg-hunter-card border border-hunter-border text-hunter-text hover:bg-hunter-border';
    case 'danger':
      return 'bg-hunter-red text-white hover:bg-hunter-redGlow shadow-glow-red';
    case 'ghost':
      return 'bg-transparent text-hunter-textMuted hover:bg-hunter-border hover:text-hunter-text';
    case 'gold':
      return 'bg-hunter-gold text-hunter-bg hover:bg-hunter-goldGlow shadow-glow-gold';
  }
});

const sizeClasses = computed(() => {
  switch (props.size) {
    case 'sm': return 'px-4 py-2.5 text-xs gap-2 min-h-[44px] min-w-[44px]';
    case 'md': return 'px-5 py-3 text-sm gap-2.5 min-h-[48px]';
    case 'lg': return 'px-8 py-4 text-base gap-3 min-h-[52px]';
  }
});
</script>

<template>
  <button
    :type="props.type"
    :disabled="disabled || loading"
    :aria-busy="loading ? 'true' : undefined"
    :class="[baseClasses, variantClasses, sizeClasses, props.class]"
    @click="emit('click', $event)"
  >
    <slot v-if="!loading" />
    <span v-else class="flex items-center gap-1.5">
      <svg class="animate-spin h-4 w-4" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" fill="none" />
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
      </svg>
      <span>Loading...</span>
    </span>
  </button>
</template>