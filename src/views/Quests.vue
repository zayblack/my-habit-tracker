<script setup lang="ts">
import { onMounted, computed, ref } from 'vue';
import { useHabitsStore } from '../stores/habits';
import { usePersistence } from '../stores/persistence';
import HabitForm from '../components/habits/HabitForm.vue';
import Button from '../components/ui/Button.vue';
import Card from '../components/ui/Card.vue';
import DifficultyBadge from '../components/ui/DifficultyBadge.vue';
import type { QuestDifficulty, QuestFrequency, StatType, Habit } from '../types';
import { STAT_ICONS, STAT_COLORS, STAT_LABELS } from '../types';
import { useDialog } from '../composables/useDialog';

const habitsStore = useHabitsStore();
const persistence = usePersistence();

const showHabitForm = ref(false);
const editingHabit = ref<Habit | null>(null);
const habitToDelete = ref<Habit | null>(null);
const deleteDialogRef = ref<HTMLElement | null>(null);
const filterDifficulty = ref<QuestDifficulty | 'All'>('All');
const filterFrequency = ref<QuestFrequency | 'All'>('All');
const filterStat = ref<StatType | 'All'>('All');

onMounted(() => {
  habitsStore.load();
});

const filteredHabits = computed(() => {
  return habitsStore.habits.filter(habit => {
    if (filterDifficulty.value !== 'All' && habit.difficulty !== filterDifficulty.value) return false;
    if (filterFrequency.value !== 'All' && habit.frequency !== filterFrequency.value) return false;
    if (filterStat.value !== 'All' && habit.stat !== filterStat.value) return false;
    return true;
  });
});

const difficulties: (QuestDifficulty | 'All')[] = ['All', 'Easy', 'Normal', 'Hard', 'S-Rank'];
const frequencies: (QuestFrequency | 'All')[] = ['All', 'Daily', 'Weekly'];
const stats: (StatType | 'All')[] = ['All', 'STR', 'AGI', 'INT', 'VIT', 'SENSE'];

const cardClass = (habit: Habit) => `relative overflow-hidden ${!habit.isActive ? 'opacity-40' : ''}`;

function openHabitForm(habit?: Habit | null) {
  editingHabit.value = habit || null;
  showHabitForm.value = true;
}

function handleNewQuestClick() {
  openHabitForm();
}

async function handleHabitSubmit(habitData: { name: string; description: string; difficulty: QuestDifficulty; frequency: QuestFrequency; stat: StatType }) {
  if (editingHabit.value) {
    habitsStore.updateHabit(editingHabit.value.id, habitData);
  } else {
    habitsStore.createHabit(habitData);
  }
  await persistence.saveAll({
    habits: habitsStore.habits,
    completions: habitsStore.completions,
  });
}

function requestDelete(habit: Habit) {
  habitToDelete.value = habit;
}

function cancelDelete() {
  habitToDelete.value = null;
}

function confirmDelete() {
  if (!habitToDelete.value) return;
  habitsStore.deleteHabit(habitToDelete.value.id);
  persistence.saveAll({
    habits: habitsStore.habits,
    completions: habitsStore.completions,
  });
  habitToDelete.value = null;
}

useDialog({
  open: () => habitToDelete.value !== null,
  dialogRef: deleteDialogRef,
  onClose: cancelDelete,
});

function handleToggleActive(habitId: string) {
  habitsStore.toggleHabitActive(habitId);
  persistence.saveAll({
    habits: habitsStore.habits,
    completions: habitsStore.completions,
  });
}
</script>

<template>
  <div class="min-h-screen bg-hunter-bg text-hunter-text font-sans">
    <div class="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%2300d4ff\' fill-opacity=\'0.02\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-50" />
    </div>
    
    <div class="relative max-w-4xl mx-auto px-4 py-6 pb-safe space-y-6">
      <!-- Header -->
      <header class="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 class="font-cinzel text-3xl sm:text-4xl text-hunter-gold tracking-tighter">Quest Log</h1>
          <p class="text-hunter-textMuted font-mono text-sm mt-1">Manage your daily and weekly quests</p>
        </div>
        <Button variant="gold" @click="handleNewQuestClick">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          New Quest
        </Button>
      </header>
      
      <!-- Filters -->
      <Card padding="md" class="border-hunter-border/50">
        <div class="flex flex-wrap gap-3">
          <div class="flex items-center gap-2">
            <label for="filter-difficulty" class="text-xs font-mono text-hunter-textMuted">Difficulty:</label>
            <select
              id="filter-difficulty"
              v-model="filterDifficulty"
              class="min-h-[44px] bg-hunter-bg border border-hunter-border rounded-lg px-3 py-2 text-sm font-mono text-hunter-text focus:outline-none focus:ring-2 focus:ring-hunter-primary/50"
            >
              <option v-for="d in difficulties" :key="d" :value="d">{{ d }}</option>
            </select>
          </div>

          <div class="flex items-center gap-2">
            <label for="filter-frequency" class="text-xs font-mono text-hunter-textMuted">Frequency:</label>
            <select
              id="filter-frequency"
              v-model="filterFrequency"
              class="min-h-[44px] bg-hunter-bg border border-hunter-border rounded-lg px-3 py-2 text-sm font-mono text-hunter-text focus:outline-none focus:ring-2 focus:ring-hunter-primary/50"
            >
              <option v-for="f in frequencies" :key="f" :value="f">{{ f }}</option>
            </select>
          </div>

          <div class="flex items-center gap-2">
            <label for="filter-stat" class="text-xs font-mono text-hunter-textMuted">Stat:</label>
            <select
              id="filter-stat"
              v-model="filterStat"
              class="min-h-[44px] bg-hunter-bg border border-hunter-border rounded-lg px-3 py-2 text-sm font-mono text-hunter-text focus:outline-none focus:ring-2 focus:ring-hunter-primary/50"
            >
              <option v-for="s in stats" :key="s" :value="s">{{ s === 'All' ? 'All' : STAT_LABELS[s] }}</option>
            </select>
          </div>
        </div>
      </Card>
      
      <!-- Habits List -->
      <div v-if="filteredHabits.length === 0" class="text-center py-12">
        <Card variant="glow" padding="lg" class="max-w-md mx-auto">
          <div class="text-6xl mb-4" aria-hidden="true">📋</div>
          <h3 class="font-cinzel text-hunter-gold text-xl mb-2">No Quests Found</h3>
          <p class="text-hunter-textMuted mb-6">
            <span v-if="habitsStore.habits.length === 0">Create your first quest to begin.</span>
            <span v-else>No quests match your current filters.</span>
          </p>
          <Button v-if="habitsStore.habits.length === 0" variant="gold" @click="handleNewQuestClick">Create First Quest</Button>
          <Button v-else variant="secondary" @click="filterDifficulty = 'All'; filterFrequency = 'All'; filterStat = 'All'">Clear Filters</Button>
        </Card>
      </div>
      
      <div v-else class="space-y-3">
        <div 
          v-for="habit in filteredHabits" 
          :key="habit.id"
          class="group relative"
        >
          <Card
            variant="glow"
            padding="md"
            :class="cardClass(habit)"
          >
            <div class="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div class="flex items-center gap-4 flex-1 min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <DifficultyBadge :difficulty="habit.difficulty" size="sm" :showXp="true" :xp="habit.xpReward" />
                  <span class="text-xs font-mono text-hunter-textMuted uppercase tracking-wider">
                    {{ habit.frequency === 'Daily' ? 'DAILY' : 'WEEKLY' }}
                  </span>
                  <span
                    class="px-2 py-0.5 text-xs font-mono rounded-full"
                    :class="habit.isActive ? 'bg-hunter-primary/20 text-hunter-primary' : 'bg-hunter-red/20 text-hunter-red'"
                  >
                    {{ habit.isActive ? 'ACTIVE' : 'INACTIVE' }}
                  </span>
                </div>
                
                <div class="flex items-center gap-3">
                  <div
                    class="w-10 h-10 rounded-lg flex items-center justify-center text-xl"
                    aria-hidden="true"
                    :style="{ background: `linear-gradient(135deg, ${STAT_COLORS[habit.stat]}30, ${STAT_COLORS[habit.stat]}10)`, color: STAT_COLORS[habit.stat] }"
                  >
                    {{ STAT_ICONS[habit.stat] }}
                  </div>
                  
                  <div class="min-w-0">
                    <h3 class="font-cinzel text-hunter-text truncate">{{ habit.name }}</h3>
                    <p v-if="habit.description" class="text-sm text-hunter-textMuted truncate">{{ habit.description }}</p>
                    <div class="flex items-center gap-3 mt-1.5 text-xs font-mono text-hunter-textMuted">
                      <span>{{ habit.currentStreak }} day streak</span>
                      <span>•</span>
                      <span>{{ habit.completions.length }} total</span>
                      <span>•</span>
                      <span>{{ STAT_LABELS[habit.stat] }}</span>
                    </div>
                  </div>
                </div>
              </div>
              
              <div class="flex items-center gap-2 flex-wrap">
                <Button
                  size="sm"
                  variant="ghost"
                  @click="openHabitForm(habit)"
                  class="text-hunter-textMuted hover:text-hunter-primary"
                  :aria-label="`Edit ${habit.name}`"
                >
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                </Button>

                <Button
                  size="sm"
                  :variant="habit.isActive ? 'secondary' : 'primary'"
                  @click="handleToggleActive(habit.id)"
                  class="text-xs"
                  :aria-label="habit.isActive ? `Deactivate ${habit.name}` : `Activate ${habit.name}`"
                >
                  {{ habit.isActive ? 'Deactivate' : 'Activate' }}
                </Button>

                <Button
                  size="sm"
                  variant="danger"
                  @click="requestDelete(habit)"
                  class="text-hunter-red hover:text-white"
                  :aria-label="`Delete ${habit.name}`"
                >
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
    
    <!-- Habit Form Modal -->
    <HabitForm
      v-model:isOpen="showHabitForm"
      :modelValue="editingHabit"
      @submit="handleHabitSubmit"
    />

    <!-- Delete Confirmation Dialog -->
    <Transition name="modal-fade">
      <div v-if="habitToDelete" class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div class="absolute inset-0 bg-black/70 backdrop-blur-sm" aria-hidden="true" @click="cancelDelete" />
        <div
          ref="deleteDialogRef"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-quest-title"
          aria-describedby="delete-quest-desc"
          tabindex="-1"
          class="relative w-full max-w-md bg-hunter-card border border-hunter-red/50 rounded-2xl p-6 shadow-glow-red animate-modal-in"
        >
          <h2 id="delete-quest-title" class="font-cinzel text-hunter-red text-xl mb-2">Delete Quest</h2>
          <p id="delete-quest-desc" class="text-hunter-textMuted mb-6">
            Permanently delete <span class="font-mono text-hunter-text">{{ habitToDelete.name }}</span> and its completion history? This cannot be undone.
          </p>
          <div class="flex gap-3">
            <Button variant="secondary" class="flex-1" @click="cancelDelete" data-autofocus>Cancel</Button>
            <Button variant="danger" class="flex-1" @click="confirmDelete">Delete</Button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>