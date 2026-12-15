<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import Button from '../ui/Button.vue';
import Input from '../ui/Input.vue';
import type { Habit, QuestDifficulty, QuestFrequency, StatType } from '../../types';
import { DIFFICULTY_XP } from '../../types';

interface Props {
  modelValue?: Habit | null;
  isOpen: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:isOpen': [value: boolean];
  submit: [habit: { name: string; description: string; difficulty: QuestDifficulty; frequency: QuestFrequency; stat: StatType }];
}>();

const isEditing = computed(() => !!props.modelValue);

const form = ref({
  name: '',
  description: '',
  difficulty: 'Normal' as QuestDifficulty,
  frequency: 'Daily' as QuestFrequency,
  stat: 'STR' as StatType,
});

const errors = ref<Record<string, string>>({});

const difficulties: { value: QuestDifficulty; label: string; xp: number }[] = [
  { value: 'Easy', label: 'Easy (10 XP)', xp: 10 },
  { value: 'Normal', label: 'Normal (25 XP)', xp: 25 },
  { value: 'Hard', label: 'Hard (50 XP)', xp: 50 },
  { value: 'S-Rank', label: 'S-Rank (100 XP)', xp: 100 },
];

const stats: { value: StatType; label: string; icon: string }[] = [
  { value: 'STR', label: 'Strength', icon: '💪' },
  { value: 'AGI', label: 'Agility', icon: '⚡' },
  { value: 'INT', label: 'Intelligence', icon: '🧠' },
  { value: 'VIT', label: 'Vitality', icon: '❤️' },
  { value: 'SENSE', label: 'Sense', icon: '👁️' },
];

watch(() => props.modelValue, (newHabit) => {
  if (newHabit) {
    form.value = {
      name: newHabit.name,
      description: newHabit.description,
      difficulty: newHabit.difficulty,
      frequency: newHabit.frequency,
      stat: newHabit.stat,
    };
  } else {
    resetForm();
  }
}, { immediate: true });

watch(() => props.isOpen, (open) => {
  if (!open) resetForm();
});

function resetForm() {
  form.value = {
    name: '',
    description: '',
    difficulty: 'Normal',
    frequency: 'Daily',
    stat: 'STR',
  };
  errors.value = {};
}

function validate(): boolean {
  errors.value = {};
  
  if (!form.value.name.trim()) {
    errors.value.name = 'Quest name is required';
  }
  
  if (form.value.name.length > 50) {
    errors.value.name = 'Quest name must be 50 characters or less';
  }
  
  return Object.keys(errors.value).length === 0;
}

function handleSubmit() {
  if (!validate()) return;
  
  emit('submit', { ...form.value });
  emit('update:isOpen', false);
}

function handleClose() {
  emit('update:isOpen', false);
}
</script>

<template>
  <Transition name="modal-fade">
    <div v-if="isOpen" class="fixed inset-0 z-50 flex items-center justify-center p-4" @click="handleClose">
      <div class="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      
      <div class="relative w-full max-w-md bg-hunter-card border border-hunter-border rounded-2xl shadow-2xl overflow-hidden animate-modal-in" @click.stop>
        <div class="flex items-center justify-between px-6 py-4 border-b border-hunter-border">
          <h3 class="text-lg font-cinzel text-hunter-gold">{{ isEditing ? 'Edit Quest' : 'New Quest' }}</h3>
          <Button variant="ghost" size="sm" @click="handleClose" class="text-hunter-textMuted hover:text-hunter-text">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </Button>
        </div>
        
        <form @submit.prevent="handleSubmit" class="p-6 space-y-5">
          <Input
            v-model="form.name"
            label="Quest Name"
            placeholder="Enter quest name..."
            :error="errors.name"
            required
            maxlength="50"
          />
          
          <Input
            v-model="form.description"
            label="Description (Optional)"
            placeholder="Describe your quest..."
            type="textarea"
            maxlength="200"
          />
          
          <div>
            <label class="block text-xs font-mono text-hunter-textMuted mb-2 uppercase tracking-wider">Difficulty</label>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="diff in difficulties"
                :key="diff.value"
                type="button"
                @click="form.difficulty = diff.value"
                class="px-3 py-2 text-xs font-mono rounded-full border-2 transition-all duration-200 flex items-center gap-1.5"
                :class="[
                  form.difficulty === diff.value 
                    ? 'border-hunter-primary bg-hunter-primary/10 text-hunter-primary shadow-glow-blue' 
                    : 'border-hunter-border text-hunter-textMuted hover:border-hunter-primary/50'
                ]"
                :style="form.difficulty === diff.value ? { borderColor: '#00d4ff' } : {}"
              >
                <span class="font-cinzel text-hunter-gold">{{ DIFFICULTY_XP[diff.value] }} XP</span>
                <span>{{ diff.label.split(' ')[0].toUpperCase() }}</span>
              </button>
            </div>
          </div>
          
          <div>
            <label class="block text-xs font-mono text-hunter-textMuted mb-2 uppercase tracking-wider">Frequency</label>
            <div class="flex gap-3">
              <label v-for="freq in ['Daily', 'Weekly']" :key="freq" class="flex-1 cursor-pointer">
                <input
                  type="radio"
                  :value="freq"
                  v-model="form.frequency"
                  class="sr-only peer"
                />
                <div class="p-3 text-center rounded-xl border-2 transition-all duration-200
                  peer-checked:border-hunter-primary peer-checked:bg-hunter-primary/10 peer-checked:text-hunter-primary
                  border-hunter-border text-hunter-textMuted hover:border-hunter-primary/50"
                >
                  <span class="font-mono uppercase tracking-wider">{{ freq === 'Daily' ? 'DAILY' : 'WEEKLY' }}</span>
                </div>
              </label>
            </div>
          </div>
          
          <div>
            <label class="block text-xs font-mono text-hunter-textMuted mb-2 uppercase tracking-wider">Primary Stat</label>
            <div class="grid grid-cols-5 gap-2">
              <button
                v-for="stat in stats"
                :key="stat.value"
                type="button"
                @click="form.stat = stat.value"
                class="p-3 rounded-xl border-2 transition-all duration-200 flex flex-col items-center gap-1.5"
                :class="[
                  form.stat === stat.value 
                    ? 'border-hunter-primary bg-hunter-primary/10 shadow-glow-blue' 
                    : 'border-hunter-border hover:border-hunter-primary/50'
                ]"
              >
                <span class="text-2xl">{{ stat.icon }}</span>
                <span class="text-xs font-mono uppercase tracking-wider">{{ stat.value }}</span>
              </button>
            </div>
          </div>
          
          <div class="flex gap-3 pt-4 border-t border-hunter-border">
            <Button variant="secondary" @click="handleClose" class="flex-1">Cancel</Button>
            <Button variant="gold" type="submit" class="flex-1">{{ isEditing ? 'Update' : 'Create' }}</Button>
          </div>
        </form>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.animate-modal-in {
  animation: modalIn 0.2s ease-out forwards;
}
@keyframes modalIn {
  from { transform: scale(0.95) translateY(20px); opacity: 0; }
  to { transform: scale(1) translateY(0); opacity: 1; }
}
</style>