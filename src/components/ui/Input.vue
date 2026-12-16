<script setup lang="ts">
import { ref, computed } from 'vue';

interface Props {
  modelValue: string;
  type?: 'text' | 'textarea' | 'number' | 'select';
  placeholder?: string;
  label?: string;
  error?: string;
  disabled?: boolean;
  required?: boolean;
  options?: { value: string; label: string }[];
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  type: 'text',
  disabled: false,
  required: false,
});

const emit = defineEmits<{
  'update:modelValue': [value: string];
  blur: [event: FocusEvent];
  focus: [event: FocusEvent];
}>();

const isFocused = ref(false);

const inputClasses = computed(() => `
  w-full bg-hunter-bg border rounded-lg px-4 py-4
  text-hunter-text placeholder-hunter-textMuted
  font-mono text-base transition-all duration-200
  focus:outline-none focus:ring-2 focus:ring-hunter-primary/50
  disabled:opacity-50 disabled:cursor-not-allowed
  min-h-[48px]
  ${props.error ? 'border-hunter-red focus:ring-hunter-red/50' : 'border-hunter-border'}
  ${isFocused.value ? 'border-hunter-primary shadow-glow-blue' : ''}
`);
</script>

<template>
  <div :class="props.class">
    <label v-if="label" :for="label.toLowerCase().replace(/\s+/g, '-')" class="block text-xs font-mono text-hunter-textMuted mb-1.5 uppercase tracking-wider">
      {{ label }} {{ props.required ? '*' : '' }}
    </label>
    
    <input
      v-if="type !== 'textarea' && type !== 'select'"
      :type="type"
      :id="label?.toLowerCase().replace(/\s+/g, '-')"
      :placeholder="placeholder"
      :value="modelValue"
      :disabled="disabled"
      :required="required"
      :class="inputClasses"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
      @focus="isFocused = true; emit('focus', $event)"
      @blur="isFocused = false; emit('blur', $event)"
    />
    
    <textarea
      v-else-if="type === 'textarea'"
      :id="label?.toLowerCase().replace(/\s+/g, '-')"
      :placeholder="placeholder"
      :value="modelValue"
      :disabled="disabled"
      :required="required"
      :class="inputClasses + ' min-h-[120px] resize-y'"
      @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
      @focus="isFocused = true; emit('focus', $event)"
      @blur="isFocused = false; emit('blur', $event)"
    />
    
    <select
      v-else
      :id="label?.toLowerCase().replace(/\s+/g, '-')"
      :value="modelValue"
      :disabled="disabled"
      :required="required"
      :class="inputClasses"
      @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
      @focus="isFocused = true; emit('focus', $event)"
      @blur="isFocused = false; emit('blur', $event)"
    >
      <option v-for="opt in options" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
    </select>
    
    <p v-if="error" class="text-xs text-hunter-red mt-1.5 font-mono">{{ error }}</p>
  </div>
</template>