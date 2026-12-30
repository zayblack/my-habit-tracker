<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useHabitsStore } from '../stores/habits';
import { useShadowsStore } from '../stores/shadows';
import { useBonusQuestsStore } from '../stores/bonusQuests';
import { useNotificationsStore } from '../stores/notifications';
import LevelDisplay from '../components/stats/LevelDisplay.vue';
import StatBars from '../components/stats/StatBars.vue';
import HabitCard from '../components/habits/HabitCard.vue';
import HabitForm from '../components/habits/HabitForm.vue';
import BonusQuestPanel from '../components/bonus/BonusQuestPanel.vue';
import Button from '../components/ui/Button.vue';
import Card from '../components/ui/Card.vue';
import type { BonusQuestTemplate } from '../data/bonusQuests';
import type { Habit, HabitInput } from '../types';
import { normalizeChainLength } from '../utils/chain';

const habitsStore = useHabitsStore();
const shadowsStore = useShadowsStore();
const bonusQuestsStore = useBonusQuestsStore();
const notificationsStore = useNotificationsStore();

const showHabitForm = ref(false);
const editingHabit = ref<Habit | null>(null);
const bonusPrefill = ref<Partial<HabitInput> | null>(null);
const pendingBonusTemplate = ref<BonusQuestTemplate | null>(null);

const todayQuests = computed(() => habitsStore.todayQuests);
const incompleteQuests = computed(() => todayQuests.value.filter(q => !q.completedToday && !q.restDay));

function clearBonusOffer() {
  bonusPrefill.value = null;
  pendingBonusTemplate.value = null;
}

function openHabitForm(habit?: Habit | null) {
  clearBonusOffer();
  editingHabit.value = habit || null;
  showHabitForm.value = true;
}

function handleNewQuestClick() {
  openHabitForm();
}

function openBonusQuest(template: BonusQuestTemplate) {
  editingHabit.value = null;
  pendingBonusTemplate.value = template;
  bonusPrefill.value = {
    name: template.name,
    description: template.description,
    difficulty: template.difficulty,
    frequency: template.frequency,
    stat: template.stat,
    deadline: null,
    chainLength: normalizeChainLength(template.frequency, template.suggestedChainLength),
  };
  showHabitForm.value = true;
}

function handleHabitSubmit(habitData: HabitInput) {
  if (editingHabit.value) {
    habitsStore.updateHabit(editingHabit.value.id, habitData);
  } else {
    habitsStore.createHabit(habitData);
    if (pendingBonusTemplate.value) {
      bonusQuestsStore.acceptOffer(pendingBonusTemplate.value.id);
      notificationsStore.show(
        'system',
        'Bonus Quest Accepted',
        `${habitData.name} was added to your quests.`,
      );
    }
  }
  // Persistence is handled by the app-level debounced autosave
}

// Clear the pending offer whenever the form closes without submitting (cancel / Escape / backdrop).
watch(showHabitForm, (open) => {
  if (!open) clearBonusOffer();
});
</script>

<template>
  <div class="min-h-screen bg-hunter-bg text-hunter-text font-sans">
    <!-- Background Pattern -->
    <div class="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%2300d4ff\' fill-opacity=\'0.02\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-50" />
      <div class="absolute inset-0 bg-gradient-to-b from-hunter-bg via-hunter-bg to-transparent" />
    </div>
    
    <div class="relative max-w-4xl mx-auto px-4 py-6 pb-safe space-y-6">
      <!-- Header -->
      <header class="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 class="font-cinzel text-3xl sm:text-4xl text-hunter-gold tracking-tighter">System Awakening</h1>
          <p class="text-hunter-textMuted font-mono text-sm mt-1">Hunter Association - Daily Quest Log</p>
        </div>
        <Button variant="gold" @click="handleNewQuestClick" class="whitespace-nowrap">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          New Quest
        </Button>
      </header>
      
      <!-- Level & Rank Display -->
      <Card variant="gold" padding="lg">
        <LevelDisplay />
      </Card>
      
      <!-- Stats Overview -->
      <Card padding="lg">
        <StatBars />
      </Card>

      <!-- Bonus Quests -->
      <BonusQuestPanel @accept="openBonusQuest" />
      
      <!-- Today's Quests -->
      <div>
        <div class="flex items-center justify-between mb-4">
          <h2 class="font-cinzel text-hunter-gold text-xl">Today's Quests</h2>
          <div class="flex items-center gap-2 text-hunter-textMuted font-mono text-sm">
            <span>{{ incompleteQuests.length }} remaining</span>
            <span class="text-hunter-primary">/</span>
            <span>{{ todayQuests.length }} total</span>
          </div>
        </div>
        
        <div v-if="todayQuests.length === 0" class="text-center py-12">
          <Card variant="glow" padding="lg" class="max-w-md mx-auto">
            <div class="text-6xl mb-4" aria-hidden="true">📜</div>
            <h3 class="font-cinzel text-hunter-gold text-xl mb-2">No Quests Available</h3>
            <p class="text-hunter-textMuted mb-6">Create your first quest to begin your hunter journey.</p>
            <Button variant="gold" @click="handleNewQuestClick">Create First Quest</Button>
          </Card>
        </div>
        
        <div v-else class="space-y-3">
          <HabitCard
            v-for="quest in todayQuests"
            :key="quest.habit.id"
            :habit="quest.habit"
            :isTodayQuest="true"
            :completedToday="quest.completedToday"
            :streak="quest.streak"
            :xpReward="quest.xpReward"
            :restDay="quest.restDay"
            :restDayMessage="quest.restDayMessage"
            :completionCount="quest.completionCount"
            :periodTarget="quest.periodTarget"
          />
        </div>
      </div>
      
      <!-- Weekly Quests (if any) -->
      <div v-if="habitsStore.weeklyQuests.length > 0" class="space-y-3">
        <h2 class="font-cinzel text-hunter-gold text-xl mb-4">Weekly Quests</h2>
        <HabitCard
          v-for="quest in habitsStore.weeklyQuests"
          :key="quest.habit.id"
          :habit="quest.habit"
          :isTodayQuest="false"
          :completedToday="quest.completedThisWeek"
          :streak="quest.streak"
          :xpReward="quest.xpReward"
        />
      </div>
      
      <!-- Quick Stats -->
      <Card padding="md" class="border-hunter-border/50">
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
          <div>
            <p class="font-cinzel text-hunter-gold text-2xl">{{ habitsStore.totalCompletions }}</p>
            <p class="text-hunter-textMuted text-xs font-mono">Total Completions</p>
          </div>
          <div>
            <p class="font-cinzel text-hunter-gold text-2xl">{{ habitsStore.todayCompletions }}</p>
            <p class="text-hunter-textMuted text-xs font-mono">Today</p>
          </div>
          <div>
            <p class="font-cinzel text-hunter-gold text-2xl">{{ habitsStore.activeHabits.length }}</p>
            <p class="text-hunter-textMuted text-xs font-mono">Active Quests</p>
          </div>
          <div>
            <p class="font-cinzel text-hunter-gold text-2xl">{{ shadowsStore.totalShadows }}</p>
            <p class="text-hunter-textMuted text-xs font-mono">Shadows Extracted</p>
          </div>
        </div>
      </Card>
    </div>
    
    <!-- Habit Form Modal -->
    <HabitForm
      v-model:isOpen="showHabitForm"
      :modelValue="editingHabit"
      :prefill="bonusPrefill"
      @submit="handleHabitSubmit"
    />
  </div>
</template>