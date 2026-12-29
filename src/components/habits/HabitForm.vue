<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import Button from '../ui/Button.vue';
import Input from '../ui/Input.vue';
import type { Habit, QuestDifficulty, QuestFrequency, StatType } from '../../types';
import { DIFFICULTY_XP } from '../../types';
import { QUEST_TEMPLATES } from '../../data/questTemplates';
import type { QuestTemplate } from '../../data/questTemplates';
import { useDialog } from '../../composables/useDialog';

interface Props {
  modelValue?: Habit | null;
  isOpen: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:isOpen': [value: boolean];
  submit: [habit: { name: string; description: string; difficulty: QuestDifficulty; frequency: QuestFrequency; stat: StatType }];
}>();

const dialogRef = ref<HTMLElement | null>(null);

const isEditing = computed(() => !!props.modelValue);

const form = ref({
  name: '',
  description: '',
  difficulty: 'Normal' as QuestDifficulty,
  frequency: 'Daily' as QuestFrequency,
  stat: 'STR' as StatType,
});

const errors = ref<Record<string, string>>({});
const selectedCategory = ref('All');
const showTemplates = ref(false);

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

const templateCategories = ['All', 'Physical', 'Mental', 'Mindfulness', 'Health', 'Discipline'];
const templateStatColors = ['#ef4444', '#22c55e', '#3b82f6', '#f59e0b', '#a855f7'];
const templateStatIcons = ['💪', '⚡', '🧠', '❤️', '👁️'];
const templateStatOrder = ['STR', 'AGI', 'INT', 'VIT', 'SENSE'];

function templateColor(stat: string): string {
  return templateStatColors[templateStatOrder.indexOf(stat)] ?? '#94a3b8';
}

function templateIcon(stat: string): string {
  return templateStatIcons[templateStatOrder.indexOf(stat)] ?? '✦';
}

const filteredTemplates = computed(() => {
  if (selectedCategory.value === 'All') return QUEST_TEMPLATES;
  return QUEST_TEMPLATES.filter(t => t.category === selectedCategory.value);
});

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
  if (!open) {
    resetForm();
    showTemplates.value = false;
  }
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

  const name = form.value.name.trim();
  if (!name) {
    errors.value.name = 'Quest name is required';
  } else if (name.length > 50) {
    errors.value.name = 'Quest name must be 50 characters or less';
  }

  return Object.keys(errors.value).length === 0;
}

function applyTemplate(template: QuestTemplate) {
  form.value = {
    name: template.name,
    description: template.description,
    difficulty: template.difficulty,
    frequency: template.frequency,
    stat: template.stat,
  };
  errors.value = {};
  showTemplates.value = false;
}

function handleSubmit() {
  if (!validate()) return;

  emit('submit', { ...form.value, name: form.value.name.trim() });
  emit('update:isOpen', false);
}

function handleClose() {
  emit('update:isOpen', false);
}

useDialog({
  open: () => props.isOpen,
  dialogRef,
  onClose: handleClose,
});
</script>

<template>
  <Transition name="modal-fade">
    <div v-if="isOpen" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/70 backdrop-blur-sm" aria-hidden="true" @click="handleClose" />

      <div
        ref="dialogRef"
        role="dialog"
        aria-modal="true"
        aria-labelledby="habit-form-title"
        tabindex="-1"
        class="relative w-full max-w-2xl bg-hunter-card border border-hunter-border rounded-2xl shadow-2xl overflow-hidden animate-modal-in"
      >
        <div class="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-hunter-border">
          <h3 id="habit-form-title" class="text-lg font-cinzel text-hunter-gold">{{ isEditing ? 'Edit Quest' : 'New Quest' }}</h3>
          <Button variant="ghost" size="sm" @click="handleClose" class="text-hunter-textMuted hover:text-hunter-text" aria-label="Close quest form">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </Button>
        </div>

        <form @submit.prevent="handleSubmit" class="p-4 sm:p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          <!-- Template Selector -->
          <div v-if="!isEditing" class="space-y-3">
            <div class="flex items-center justify-between gap-3 flex-wrap">
              <span id="quest-templates-label" class="text-xs font-mono text-hunter-textMuted uppercase tracking-wider">Quest Templates</span>
              <Button
                variant="ghost"
                size="sm"
                @click="showTemplates = !showTemplates"
                class="text-hunter-primary"
                :aria-expanded="showTemplates"
                aria-controls="quest-templates-panel"
              >
                {{ showTemplates ? 'Hide' : 'Browse' }} Templates
              </Button>
            </div>

            <div v-if="showTemplates" id="quest-templates-panel" class="space-y-3 animate-in">
              <div class="flex flex-wrap gap-2" role="group" aria-label="Template categories">
                <button
                  v-for="cat in templateCategories"
                  :key="cat"
                  type="button"
                  @click="selectedCategory = cat"
                  class="px-4 py-2 min-h-[44px] text-xs font-mono rounded-full border transition-all"
                  :aria-pressed="selectedCategory === cat"
                  :class="selectedCategory === cat
                    ? 'border-hunter-primary bg-hunter-primary/10 text-hunter-primary'
                    : 'border-hunter-border text-hunter-textMuted hover:border-hunter-primary/50'"
                >
                  {{ cat }}
                </button>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto">
                <button
                  v-for="template in filteredTemplates"
                  :key="template.id"
                  type="button"
                  @click="applyTemplate(template)"
                  class="p-3 min-h-[44px] rounded-xl border-2 transition-all text-left hover:border-hunter-primary/50 hover:bg-hunter-primary/5 border-hunter-border hover:shadow-glow-blue"
                  :aria-label="`Use template: ${template.name} (${template.difficulty}, ${template.frequency}, ${template.stat})`"
                >
                  <div class="flex items-start gap-2">
                    <div
                      class="w-8 h-8 rounded-lg flex items-center justify-center text-lg flex-shrink-0"
                      aria-hidden="true"
                      :style="{ background: `linear-gradient(135deg, ${templateColor(template.stat)}30, transparent)`, color: templateColor(template.stat) }"
                    >
                      {{ templateIcon(template.stat) }}
                    </div>
                    <div class="flex-1 min-w-0">
                      <p class="font-cinzel text-hunter-text text-sm truncate">{{ template.name }}</p>
                      <p class="text-xs text-hunter-textMuted truncate">{{ template.description }}</p>
                      <div class="flex items-center gap-2 mt-1">
                        <span class="px-1.5 py-0.5 text-[10px] font-mono rounded" :style="{ background: `linear-gradient(135deg, ${templateColor(template.stat)}30, transparent)`, color: templateColor(template.stat) }">{{ template.stat }}</span>
                        <span class="px-1.5 py-0.5 text-[10px] font-mono rounded bg-hunter-border/50 text-hunter-textMuted">{{ template.difficulty }}</span>
                        <span class="px-1.5 py-0.5 text-[10px] font-mono rounded bg-hunter-border/50 text-hunter-textMuted">{{ template.frequency }}</span>
                      </div>
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>

          <Input
            v-model="form.name"
            label="Quest Name"
            placeholder="Enter quest name..."
            :error="errors.name"
            required
            :maxlength="50"
          />

          <Input
            v-model="form.description"
            label="Description (Optional)"
            placeholder="Describe your quest..."
            type="textarea"
            :maxlength="200"
          />

          <fieldset>
            <legend class="block text-xs font-mono text-hunter-textMuted mb-2 uppercase tracking-wider">Difficulty</legend>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="diff in difficulties"
                :key="diff.value"
                type="button"
                @click="form.difficulty = diff.value"
                :aria-pressed="form.difficulty === diff.value"
                class="px-4 py-2.5 min-h-[44px] text-xs font-mono rounded-full border-2 transition-all duration-200 flex items-center gap-1.5"
                :class="[
                  form.difficulty === diff.value
                    ? 'border-hunter-primary bg-hunter-primary/10 text-hunter-primary shadow-glow-blue'
                    : 'border-hunter-border text-hunter-textMuted hover:border-hunter-primary/50'
                ]"
              >
                <span class="font-cinzel text-hunter-gold">{{ DIFFICULTY_XP[diff.value] }} XP</span>
                <span>{{ diff.label.split(' ')[0].toUpperCase() }}</span>
              </button>
            </div>
          </fieldset>

          <fieldset>
            <legend class="block text-xs font-mono text-hunter-textMuted mb-2 uppercase tracking-wider">Frequency</legend>
            <div class="flex gap-3">
              <label v-for="freq in ['Daily', 'Weekly']" :key="freq" class="flex-1 cursor-pointer">
                <input
                  type="radio"
                  :value="freq"
                  v-model="form.frequency"
                  class="sr-only peer"
                />
                <div class="p-3 min-h-[48px] flex items-center justify-center text-center rounded-xl border-2 transition-all duration-200
                  peer-checked:border-hunter-primary peer-checked:bg-hunter-primary/10 peer-checked:text-hunter-primary
                  peer-focus-visible:ring-2 peer-focus-visible:ring-hunter-primary peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-hunter-card
                  border-hunter-border text-hunter-textMuted hover:border-hunter-primary/50"
                >
                  <span class="font-mono uppercase tracking-wider">{{ freq === 'Daily' ? 'DAILY' : 'WEEKLY' }}</span>
                </div>
              </label>
            </div>
          </fieldset>

          <fieldset>
            <legend class="block text-xs font-mono text-hunter-textMuted mb-2 uppercase tracking-wider">Primary Stat</legend>
            <div class="grid grid-cols-5 gap-2 sm:gap-3">
              <button
                v-for="stat in stats"
                :key="stat.value"
                type="button"
                @click="form.stat = stat.value"
                :aria-pressed="form.stat === stat.value"
                :aria-label="`${stat.label} (${stat.value})`"
                class="p-2 sm:p-4 rounded-xl border-2 transition-all duration-200 flex flex-col items-center justify-center gap-2 min-h-[60px] min-w-[44px]"
                :class="[
                  form.stat === stat.value
                    ? 'border-hunter-primary bg-hunter-primary/10 shadow-glow-blue'
                    : 'border-hunter-border hover:border-hunter-primary/50'
                ]"
              >
                <span class="text-2xl sm:text-3xl" aria-hidden="true">{{ stat.icon }}</span>
                <span class="text-sm font-mono uppercase tracking-wider">{{ stat.value }}</span>
              </button>
            </div>
          </fieldset>

          <div class="flex gap-3 pt-4 border-t border-hunter-border">
            <Button variant="secondary" @click="handleClose" class="flex-1 py-3 text-base min-h-[52px]">Cancel</Button>
            <Button variant="gold" type="submit" class="flex-1 py-3 text-base min-h-[52px]">{{ isEditing ? 'Update' : 'Create' }}</Button>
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
.animate-in {
  animation: animateIn 0.3s ease-out forwards;
}
@keyframes animateIn {
  from { opacity: 0; transform: translateY(-10px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
