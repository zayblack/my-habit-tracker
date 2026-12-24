<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue';
import Button from './Button.vue';

interface Props {
  modelValue: boolean;
  title?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  closeOnOverlayClick?: boolean;
  showCloseButton?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  size: 'md',
  closeOnOverlayClick: true,
  showCloseButton: true,
});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  close: [];
}>();

const sizeClasses = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  full: 'max-w-[90vw]',
};

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.modelValue) {
    close();
  }
}

function handleOverlayClick() {
  if (props.closeOnOverlayClick) close();
}

function close() {
  emit('update:modelValue', false);
  emit('close');
}

onMounted(() => {
  document.addEventListener('keydown', handleKeydown);
  if (props.modelValue) document.body.style.overflow = 'hidden';
});

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown);
  document.body.style.overflow = '';
});

watch(() => props.modelValue, (val) => {
  if (val) document.body.style.overflow = 'hidden';
  else document.body.style.overflow = '';
});
</script>

<template>
  <Transition name="modal-fade">
    <div v-if="modelValue" class="fixed inset-0 z-50 flex items-center justify-center p-4" @click="handleOverlayClick">
      <div class="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      
      <div 
        class="relative w-full bg-hunter-card border border-hunter-border rounded-2xl shadow-2xl overflow-hidden animate-modal-in"
        :class="sizeClasses[size]"
        @click.stop
      >
        <div v-if="title || showCloseButton" class="flex items-center justify-between px-6 py-4 border-b border-hunter-border">
          <h3 v-if="title" class="text-lg font-cinzel text-hunter-gold">{{ title }}</h3>
          <Button 
            v-if="showCloseButton" 
            variant="ghost" 
            size="sm" 
            @click="close"
            class="text-hunter-textMuted hover:text-hunter-text"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </Button>
        </div>
        
        <div class="p-6 max-h-[70vh] overflow-y-auto">
          <slot />
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: all 0.2s ease-out;
}
.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
.modal-fade-enter-from .animate-modal-in,
.modal-fade-leave-to .animate-modal-in {
  transform: scale(0.95) translateY(20px);
  opacity: 0;
}
.animate-modal-in {
  animation: modalIn 0.2s ease-out forwards;
}
@keyframes modalIn {
  from { transform: scale(0.95) translateY(20px); opacity: 0; }
  to { transform: scale(1) translateY(0); opacity: 1; }
}
</style>