<script setup lang="ts">
import { useAnimations } from '../../composables/useAnimations';

const { toasts } = useAnimations();
</script>

<template>
  <div class="fixed bottom-20 right-4 z-50 flex flex-col-reverse gap-3 pointer-events-none max-w-sm w-full">
    <div v-for="toast in toasts" :key="toast.id" class="pointer-events-auto flex items-center gap-3 p-4 min-w-[280px] max-w-sm rounded-xl border-2 backdrop-blur-sm shadow-lg animate-slide-up"
      :class="[
        toast.type === 'success' ? 'border-hunter-primary bg-hunter-primary/10 shadow-glow-green' :
        toast.type === 'error' ? 'border-hunter-red bg-hunter-red/10 shadow-glow-red' :
        toast.type === 'warning' ? 'border-hunter-gold bg-hunter-gold/10 shadow-glow-gold' :
        'border-hunter-primary bg-hunter-primary/10 shadow-glow-blue',
        'animate-slide-up'
      ]"
    >
      <div class="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-lg"
        :class="[
          toast.type === 'success' ? 'bg-hunter-primary/20 text-hunter-primary' :
          toast.type === 'error' ? 'bg-hunter-red/20 text-hunter-red' :
          toast.type === 'warning' ? 'bg-hunter-gold/20 text-hunter-gold' :
          'bg-hunter-primary/20 text-hunter-primary'
        ]">
      <svg v-if="toast.type === 'success'" class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
      </svg>
      <svg v-else-if="toast.type === 'error'" class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
      </svg>
      <svg v-else-if="toast.type === 'warning'" class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77-1.333.192 3 1.732 3z" />
      </svg>
      <svg v-else class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    </div>
    <p class="text-sm font-mono text-hunter-text flex-1">{{ toast.message }}</p>
    <button 
      @click="$emit('remove-toast', toast.id)"
      class="flex-shrink-0 text-hunter-textMuted hover:text-hunter-text transition-colors p-1"
    >
      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
  </div>
  </div>
</template>