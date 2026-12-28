<script setup lang="ts">
import Button from './Button.vue';

defineProps<{
  show: boolean;
}>();

const emit = defineEmits<{
  update: [];
  dismiss: [];
}>();
</script>

<template>
  <Transition name="pwa-update">
    <div
      v-if="show"
      class="fixed inset-x-0 top-3 z-[70] flex justify-center px-3 pointer-events-none"
      role="status"
      aria-live="polite"
    >
      <div class="w-full max-w-lg pointer-events-auto bg-hunter-card/95 backdrop-blur-xl border border-hunter-primary/60 rounded-2xl shadow-glow-blue p-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <div class="flex items-start gap-3 flex-1 min-w-0">
          <div class="w-10 h-10 rounded-xl bg-hunter-primary/15 border border-hunter-primary/40 flex items-center justify-center text-hunter-primary text-lg shrink-0" aria-hidden="true">
            ✦
          </div>
          <div class="min-w-0">
            <p class="font-cinzel text-hunter-gold text-sm uppercase tracking-wider">New Version Available</p>
            <p class="text-hunter-textMuted text-sm mt-0.5">A new version of the Hunter System is ready to install.</p>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <Button variant="primary" size="sm" class="flex-1 sm:flex-none" @click="emit('update')">
            Update Now
          </Button>
          <Button variant="ghost" size="sm" @click="emit('dismiss')">
            Later
          </Button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.pwa-update-enter-active,
.pwa-update-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}
.pwa-update-enter-from,
.pwa-update-leave-to {
  opacity: 0;
  transform: translateY(-12px);
}
</style>
