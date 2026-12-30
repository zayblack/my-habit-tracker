<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useHunterStore } from '../stores/hunter';
import { useBonusQuestsStore } from '../stores/bonusQuests';
import { useNotificationsStore } from '../stores/notifications';
import { useSFX } from '../composables/useSFX';
import Button from '../components/ui/Button.vue';
import Card from '../components/ui/Card.vue';
import type { StatType } from '../types';
import { STAT_LABELS, STAT_ICONS, STAT_COLORS, STAT_ORDER } from '../types';

const router = useRouter();
const hunterStore = useHunterStore();
const bonusQuestsStore = useBonusQuestsStore();
const notificationsStore = useNotificationsStore();
const sfx = useSFX();

const selectionMode = ref<'preset' | 'custom'>('preset');
const selectedPreset = ref<string | null>(null);
const customStats = ref<StatType[]>([]);
const isTransitioning = ref(false);
const showCustomConfirm = ref(false);

const presets: { 
  id: string; 
  title: string; 
  description: string; 
  stats: StatType[]; 
  focus: string[];
  icon: string;
  gradient: string;
}[] = [
  {
    id: 'str',
    title: 'The Warrior\'s Path',
    description: 'Build physical strength through consistent training. Focus on bodyweight exercises, resistance training, and progressive overload.',
    stats: ['STR'],
    focus: ['Push-ups, squats, planks', 'Weight training sessions', 'Active recovery & mobility'],
    icon: STAT_ICONS.STR,
    gradient: STAT_COLORS.STR,
  },
  {
    id: 'agi',
    title: 'The Assassin\'s Path',
    description: 'Develop speed, coordination, and explosive movement. Sprint drills, footwork, and mobility flows.',
    stats: ['AGI'],
    focus: ['Sprint intervals & agility ladders', 'Balance & coordination drills', 'Sport-specific footwork'],
    icon: STAT_ICONS.AGI,
    gradient: STAT_COLORS.AGI,
  },
  {
    id: 'int',
    title: 'The Mage\'s Path',
    description: 'Sharpen your mind through deliberate practice. Deep study blocks, skill acquisition, and knowledge synthesis.',
    stats: ['INT'],
    focus: ['Focused study sessions', 'Reading & note-taking', 'Practice & skill drills'],
    icon: STAT_ICONS.INT,
    gradient: STAT_COLORS.INT,
  },
  {
    id: 'vit',
    title: 'The Tank\'s Path',
    description: 'Fortify your body\'s foundation. Sleep discipline, hydration, nutrition, and endurance conditioning.',
    stats: ['VIT'],
    focus: ['Consistent sleep schedule', 'Hydration & nutrition tracking', 'Steady-state cardio'],
    icon: STAT_ICONS.VIT,
    gradient: STAT_COLORS.VIT,
  },
  {
    id: 'sense',
    title: 'The Ranger\'s Path',
    description: 'Heighten awareness and mental clarity. Mindfulness, meditation, and sensory grounding practices.',
    stats: ['SENSE'],
    focus: ['Breath awareness & meditation', 'Body scanning & grounding', 'Observation exercises'],
    icon: STAT_ICONS.SENSE,
    gradient: STAT_COLORS.SENSE,
  },
  {
    id: 'all',
    title: 'The Polymath\'s Path',
    description: 'Master all five disciplines. Balanced development across strength, agility, intellect, vitality, and sense.',
    stats: ['STR', 'AGI', 'INT', 'VIT', 'SENSE'],
    focus: ['Full-body strength training', 'Agility & mobility work', 'Deep study & skill practice', 'Sleep, hydration & cardio', 'Daily mindfulness'],
    icon: '⚜️',
    gradient: 'linear-gradient(135deg, #a855f7, #00d4ff, #ffd700, #22c55e, #ef4444)',
  },
];

const hybridNames: Record<string, string> = {
  'STR,INT': 'Magic Swordsman',
  'INT,STR': 'Magic Swordsman',
  'STR,AGI': 'Battle Dancer',
  'AGI,STR': 'Battle Dancer',
  'STR,VIT': 'Juggernaut',
  'VIT,STR': 'Juggernaut',
  'STR,SENSE': 'Weapon Master',
  'SENSE,STR': 'Weapon Master',
  'AGI,INT': 'Spellblade',
  'INT,AGI': 'Spellblade',
  'AGI,VIT': 'Swift Guardian',
  'VIT,AGI': 'Swift Guardian',
  'AGI,SENSE': 'Shadow Stalker',
  'SENSE,AGI': 'Shadow Stalker',
  'INT,VIT': 'Sage',
  'VIT,INT': 'Sage',
  'INT,SENSE': 'Oracle',
  'SENSE,INT': 'Oracle',
  'VIT,SENSE': 'Monk',
  'SENSE,VIT': 'Monk',
  'STR,AGI,INT': 'Arcane Blademaster',
  'STR,INT,VIT': 'Runic Knight',
  'STR,AGI,VIT': 'Champion',
  'AGI,INT,VIT': 'Phantom Sage',
  'STR,AGI,SENSE': 'Blade Dancer',
  'INT,VIT,SENSE': 'Mystic',
};

function getHybridName(stats: StatType[]): string {
  if (stats.length <= 1) return '';
  const key = [...stats].sort().join(',');
  return hybridNames[key] || `${stats.map(s => STAT_LABELS[s]).join(' / ')}`;
}

function getHybridDescription(stats: StatType[]): string {
  const name = getHybridName(stats);
  if (!name) return '';
  
  const descriptions: Record<string, string> = {
    'Magic Swordsman': 'Blend steel with spellcraft. Physical might amplified by arcane knowledge.',
    'Battle Dancer': 'Flow like water, strike like lightning. Graceful movement meets raw power.',
    'Juggernaut': 'An unstoppable force. Iron body, iron will.',
    'Weapon Master': 'Precision through awareness. Every strike finds its mark.',
    'Spellblade': 'Speed of thought, speed of blade. Magic guides the edge.',
    'Swift Guardian': 'Protect with agility, endure with vitality. The shield that never breaks.',
    'Shadow Stalker': 'Unseen, unheard. Awareness guides every silent step.',
    'Sage': 'Wisdom forged in discipline. Knowledge sustains the body.',
    'Oracle': 'Insight beyond the veil. Mind and spirit in perfect harmony.',
    'Monk': 'Body as temple, mind as sanctuary. Discipline in all things.',
    'Arcane Blademaster': 'Master of steel, speed, and spell. The complete warrior-scholar.',
    'Runic Knight': 'Ancient power etched into flesh and steel. Knowledge is armor.',
    'Champion': 'Peak physical excellence. Strength, speed, and endurance unified.',
    'Phantom Sage': 'Elusive wisdom. Agile mind, agile body, enduring spirit.',
    'Blade Dancer': 'Artistry in motion. Blade, body, and awareness as one.',
    'Mystic': 'Transcendent understanding. Spirit guides form.',
  };
  
  return descriptions[name] || `A unique path combining ${stats.map(s => STAT_LABELS[s].toLowerCase()).join(', ')}.`;
}

function getHybridFocus(stats: StatType[]): string[] {
  const focusMap: Record<StatType, string[]> = {
    STR: ['Push-ups, squats, planks', 'Weight training sessions', 'Active recovery & mobility'],
    AGI: ['Sprint intervals & agility ladders', 'Balance & coordination drills', 'Sport-specific footwork'],
    INT: ['Focused study sessions', 'Reading & note-taking', 'Practice & skill drills'],
    VIT: ['Consistent sleep schedule', 'Hydration & nutrition tracking', 'Steady-state cardio'],
    SENSE: ['Breath awareness & meditation', 'Body scanning & grounding', 'Observation exercises'],
  };
  
  // Pick 1-2 focus items from each selected stat
  const focuses: string[] = [];
  for (const stat of stats) {
    const statFocus = focusMap[stat];
    focuses.push(statFocus[0]);
    if (stats.length <= 2) focuses.push(statFocus[1]);
  }
  return focuses.slice(0, 5);
}

const isPresetSelected = (id: string) => selectedPreset.value === id;
const isCustomStatSelected = (stat: StatType) => customStats.value.includes(stat);
const canConfirmCustom = computed(() => customStats.value.length >= 2 && customStats.value.length <= 3);
const customHybridName = computed(() => getHybridName(customStats.value));
const customHybridDesc = computed(() => getHybridDescription(customStats.value));
const customHybridFocus = computed(() => getHybridFocus(customStats.value));

async function choosePreset(id: string) {
  if (isTransitioning.value) return;
  
  const preset = presets.find(p => p.id === id);
  if (!preset) return;
  
  isTransitioning.value = true;
  selectedPreset.value = id;
  sfx.play.click();
  
  await new Promise(resolve => setTimeout(resolve, 300));
  
  // Set focus categories for all stats in preset
  for (const stat of preset.stats) {
    bonusQuestsStore.toggleFocus(stat);
  }
  
  // Create starter quests
  await createStarterQuests(preset.stats);
  
  // Welcome notification
  if (hunterStore.state.level === 1 && hunterStore.state.totalXp === 0) {
    const name = preset.stats.length > 1 ? preset.title : `the ${STAT_LABELS[preset.stats[0]]} path`;
    notificationsStore.show(
      'system',
      'Welcome, Hunter',
      `You have chosen ${name}. Your journey begins now.`,
    );
  }
  
  isTransitioning.value = false;
  router.push({ name: 'dashboard' });
}

function toggleCustomStat(stat: StatType) {
  const idx = customStats.value.indexOf(stat);
  if (idx >= 0) {
    customStats.value = customStats.value.filter(s => s !== stat);
  } else if (customStats.value.length < 3) {
    customStats.value = [...customStats.value, stat];
  }
  sfx.play.click();
}

function openCustomMode() {
  selectionMode.value = 'custom';
  customStats.value = [];
  sfx.play.click();
}

function backToPresets() {
  selectionMode.value = 'preset';
  customStats.value = [];
  sfx.play.click();
}

async function confirmCustom() {
  if (!canConfirmCustom.value || isTransitioning.value) return;
  
  isTransitioning.value = true;
  showCustomConfirm.value = false;
  sfx.play.click();
  
  await new Promise(resolve => setTimeout(resolve, 300));
  
  // Set focus categories
  for (const stat of customStats.value) {
    bonusQuestsStore.toggleFocus(stat);
  }
  
  // Create starter quests
  await createStarterQuests(customStats.value);
  
  // Welcome notification
  if (hunterStore.state.level === 1 && hunterStore.state.totalXp === 0) {
    notificationsStore.show(
      'system',
      'Welcome, Hunter',
      `You have forged the ${customHybridName.value} path. Your journey begins now.`,
    );
  }
  
  isTransitioning.value = false;
  router.push({ name: 'dashboard' });
}

async function createStarterQuests(stats: StatType[]) {
  const { useHabitsStore } = await import('../stores/habits');
  const habitsStore = useHabitsStore();
  
  if (habitsStore.habits.length > 0) return;
  
  // For multiple stats, create 1-2 quests per stat
  const questsPerStat = stats.length === 1 ? 3 : stats.length === 2 ? 2 : 1;
  const allQuests: Array<{ name: string; description: string; difficulty: 'Easy' | 'Normal'; frequency: 'Daily' | 'MWF' | 'TTHS'; stat: StatType }> = [];
  
  for (const stat of stats) {
    const baseQuests = getBaseQuests(stat);
    allQuests.push(...baseQuests.slice(0, questsPerStat).map(q => ({ ...q, stat })));
  }
  
  for (const quest of allQuests) {
    habitsStore.createHabit({
      name: quest.name,
      description: quest.description,
      difficulty: quest.difficulty,
      frequency: quest.frequency,
      stat: quest.stat,
      deadline: null,
      chainLength: null,
    });
  }
  
  notificationsStore.show(
    'quest_complete',
    'Starter Quests Added',
    `${allQuests.length} quests added across ${stats.length} discipline${stats.length > 1 ? 's' : ''}.`,
  );
}

function getBaseQuests(stat: StatType) {
  const baseQuests: Record<StatType, Array<{ name: string; description: string; difficulty: 'Easy' | 'Normal'; frequency: 'Daily' | 'MWF' | 'TTHS' }>> = {
    STR: [
      { name: 'Morning Bodyweight Circuit', description: '10 push-ups, 20 bodyweight squats, 30-second plank', difficulty: 'Easy', frequency: 'Daily' },
      { name: 'Evening Stretch & Mobility', description: '5-minute full-body stretch focusing on hips and shoulders', difficulty: 'Easy', frequency: 'Daily' },
      { name: 'Strength Training Session', description: 'Full-body resistance workout (gym or home)', difficulty: 'Normal', frequency: 'MWF' },
    ],
    AGI: [
      { name: 'Morning Mobility Flow', description: '5-minute dynamic stretching and joint circles', difficulty: 'Easy', frequency: 'Daily' },
      { name: 'Sprint Intervals', description: '6 x 30m sprints with full recovery', difficulty: 'Normal', frequency: 'TTHS' },
      { name: 'Agility Ladder / Footwork Drills', description: '10 minutes of ladder patterns or cone drills', difficulty: 'Normal', frequency: 'MWF' },
    ],
    INT: [
      { name: 'Deep Study Block', description: '45 minutes of focused, distraction-free learning', difficulty: 'Normal', frequency: 'Daily' },
      { name: 'Read & Synthesize', description: 'Read 20 pages and write 3 key takeaways', difficulty: 'Easy', frequency: 'Daily' },
      { name: 'Skill Practice Session', description: 'Deliberate practice on a target skill (coding, language, instrument)', difficulty: 'Normal', frequency: 'MWF' },
    ],
    VIT: [
      { name: 'Hydration Protocol', description: 'Drink 500ml water on waking + 2L throughout the day', difficulty: 'Easy', frequency: 'Daily' },
      { name: 'Sleep Discipline', description: 'Lights out by 22:30, no screens 30 min before', difficulty: 'Normal', frequency: 'Daily' },
      { name: 'Zone 2 Cardio', description: '45 minutes steady-state cardio at conversational pace', difficulty: 'Normal', frequency: 'MWF' },
    ],
    SENSE: [
      { name: 'Morning Grounding', description: '2-minute 5-4-3-2-1 sensory grounding exercise', difficulty: 'Easy', frequency: 'Daily' },
      { name: 'Breath Awareness', description: '10 minutes of box breathing or meditation', difficulty: 'Easy', frequency: 'Daily' },
      { name: 'Evening Reflection', description: 'Journal 3 observations from the day without judgment', difficulty: 'Normal', frequency: 'Daily' },
    ],
  };
  
  return baseQuests[stat] || [];
}

function skipForNow() {
  router.push({ name: 'dashboard' });
}
</script>

<template>
  <div class="min-h-screen bg-hunter-bg relative overflow-hidden" data-testid="home-page">
    <!-- Animated background -->
    <div class="absolute inset-0" aria-hidden="true">
      <div class="absolute inset-0 bg-gradient-to-br from-hunter-bg via-hunter-card/20 to-hunter-bg" />
      <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=%2760%27 height=%2760%27 viewBox=%270 0 60 60%27 xmlns=%27http://www.w3.org/2000/svg%27%3E%3Cg fill=%27none%27 fill-rule=%27evenodd%27%3E%3Cg fill=%27%23a855f7%27 fill-opacity=%270.03%27%3E%3Cpath d=%27M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z%27/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-50" />
      
      <!-- Floating particles -->
      <div v-for="i in 15" :key="i" class="absolute rounded-full bg-hunter-primary/10 animate-float" 
        :style="{
          width: `${8 + (i * 3) % 20}px`,
          height: `${8 + (i * 3) % 20}px`,
          top: `${(i * 7) % 100}%`,
          left: `${(i * 11) % 100}%`,
          animationDelay: `${i * 0.5}s`,
          animationDuration: `${15 + (i * 2) % 10}s`,
        }" />
    </div>

    <main id="main-content" class="relative z-10 min-h-screen flex flex-col items-center justify-center px-4 py-12">
      
      <!-- Header -->
      <header class="text-center mb-10 animate-fade-in-up">
        <div class="inline-flex items-center gap-3 px-6 py-3 rounded-full bg-hunter-primary/10 border border-hunter-primary/30 mb-6">
          <span class="text-3xl" aria-hidden="true">⚔️</span>
          <span class="font-cinzel text-hunter-gold text-xl tracking-wider">Solo Leveling Habits</span>
        </div>
        <h1 class="font-cinzel text-4xl sm:text-5xl lg:text-6xl text-hunter-text font-bold tracking-tight mb-4">
          Arise, Hunter.
        </h1>
        <p class="text-hunter-textMuted text-lg sm:text-xl max-w-2xl mx-auto leading-relaxed font-mono text-sm sm:text-base">
          Transform your daily habits into quests. Gain XP, level up your stats, unlock skills, and build your Shadow Army.
          Choose your path to begin your awakening.
        </p>
      </header>

      <!-- Preset Paths -->
      <section v-if="selectionMode === 'preset'" class="w-full max-w-5xl animate-fade-in-up" style="animation-delay: 0.1s;">
        <div class="text-center mb-8">
          <h2 class="font-cinzel text-hunter-gold text-2xl sm:text-3xl mb-2">Choose Your Path</h2>
          <p class="text-hunter-textMuted font-mono text-sm">Your focus determines starter quests and bonus quest eligibility.</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          <article
            v-for="preset in presets"
            :key="preset.id"
            class="group relative bg-hunter-card/50 border border-hunter-border/50 rounded-2xl p-5 hover:border-hunter-primary/50 transition-all duration-300 cursor-pointer"
            :class="[
              isPresetSelected(preset.id)
                ? 'border-hunter-primary shadow-glow-purple ring-2 ring-hunter-primary/30 scale-[1.02]'
                : '',
              isTransitioning && isPresetSelected(preset.id)
                ? 'animate-pulse-glow'
                : ''
            ]"
            @click="choosePreset(preset.id)"
            @keydown.enter="choosePreset(preset.id)"
            @keydown.space.prevent="choosePreset(preset.id)"
            tabindex="0"
            role="button"
            :aria-pressed="isPresetSelected(preset.id)"
            :aria-label="`Choose ${preset.title}`"
          >
            <!-- Stat Icon -->
            <div class="absolute top-4 right-4 w-14 h-14 rounded-xl flex items-center justify-center text-2xl opacity-10 group-hover:opacity-30 transition-opacity"
              :style="{ background: `linear-gradient(135deg, ${preset.gradient}30, transparent)` }"
              aria-hidden="true">
              {{ preset.icon }}
            </div>

            <!-- Stat Badges -->
            <div class="mb-4 flex flex-wrap gap-1.5">
              <span v-for="stat in preset.stats" :key="stat" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono uppercase tracking-wider"
                :style="{
                  background: `linear-gradient(135deg, ${STAT_COLORS[stat]}20, ${STAT_COLORS[stat]}10)`,
                  borderColor: `${STAT_COLORS[stat]}60`,
                  color: STAT_COLORS[stat],
                }">
                <span class="text-base">{{ STAT_ICONS[stat] }}</span>
                {{ STAT_LABELS[stat] }}
              </span>
            </div>

            <!-- Title -->
            <h3 class="font-cinzel text-hunter-text text-lg mb-2">{{ preset.title }}</h3>
            
            <!-- Description -->
            <p class="text-hunter-textMuted text-sm mb-4 leading-relaxed">{{ preset.description }}</p>

            <!-- Focus Areas -->
            <ul class="space-y-1.5 mb-5 text-xs">
              <li v-for="(focus, index) in preset.focus" :key="index" class="flex items-center gap-2 text-hunter-textMuted/80">
                <svg class="w-3 h-3 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
                </svg>
                {{ focus }}
              </li>
            </ul>

            <!-- Select Button -->
            <Button
              variant="primary"
              size="lg"
              class="w-full min-h-[52px] font-cinzel"
              :disabled="isTransitioning && !isPresetSelected(preset.id)"
              :loading="isTransitioning && isPresetSelected(preset.id)"
            >
              <span v-if="isPresetSelected(preset.id)">Path Chosen</span>
              <span v-else>Choose This Path</span>
            </Button>
          </article>
        </div>

        <!-- Custom Path Option -->
        <Card variant="gold" padding="md" class="border-hunter-gold/30">
          <div class="flex items-center justify-between">
            <div>
              <p class="font-cinzel text-hunter-gold text-lg">Forge Your Own Path</p>
              <p class="text-hunter-textMuted text-sm mt-1">Combine 2-3 disciplines to create a unique hybrid class.</p>
            </div>
            <Button variant="gold" size="md" @click="openCustomMode" class="min-h-[44px]">
              Create Custom
            </Button>
          </div>
        </Card>

        <!-- Skip Option -->
        <div class="text-center mt-8">
          <Button
            variant="ghost"
            size="md"
            @click="skipForNow"
            class="text-hunter-textMuted hover:text-hunter-text font-mono text-sm"
          >
            Skip for now →
          </Button>
          <p class="text-hunter-textMuted/50 text-xs mt-2 font-mono">You can set your focus later in the Dashboard or Profile.</p>
        </div>
      </section>

      <!-- Custom Path Builder -->
      <section v-else class="w-full max-w-2xl animate-fade-in-up" style="animation-delay: 0.1s;">
        <div class="text-center mb-8">
          <Button variant="ghost" size="sm" @click="backToPresets" class="mb-4 justify-self-start">
            ← Back to Paths
          </Button>
          <h2 class="font-cinzel text-hunter-gold text-2xl sm:text-3xl mb-2">Forge Your Path</h2>
          <p class="text-hunter-textMuted font-mono text-sm">Select 2-3 disciplines to create a unique hybrid class.</p>
        </div>

        <!-- Stat Selection -->
        <div class="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-8">
          <button
            v-for="stat in STAT_ORDER"
            :key="stat"
            type="button"
            class="relative group bg-hunter-card/50 border border-hunter-border/50 rounded-2xl p-5 hover:border-hunter-primary/50 transition-all duration-300 cursor-pointer min-h-[140px] flex flex-col items-center justify-center gap-3"
            :class="[
              isCustomStatSelected(stat)
                ? 'border-hunter-primary shadow-glow-purple ring-2 ring-hunter-primary/30 scale-[1.02]'
                : '',
            ]"
            @click="toggleCustomStat(stat)"
            :aria-pressed="isCustomStatSelected(stat)"
            :aria-label="`${isCustomStatSelected(stat) ? 'Remove' : 'Add'} ${STAT_LABELS[stat]} to your path`"
            :disabled="customStats.length >= 3 && !isCustomStatSelected(stat)"
          >
            <div class="w-16 h-16 rounded-xl flex items-center justify-center text-3xl opacity-10 group-hover:opacity-30 transition-opacity"
              :style="{ background: `linear-gradient(135deg, ${STAT_COLORS[stat]}30, transparent)` }"
              aria-hidden="true">
              {{ STAT_ICONS[stat] }}
            </div>
            
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono uppercase tracking-wider"
              :style="{
                background: `linear-gradient(135deg, ${STAT_COLORS[stat]}20, ${STAT_COLORS[stat]}10)`,
                borderColor: `${STAT_COLORS[stat]}60`,
                color: STAT_COLORS[stat],
              }">
              <span class="text-lg">{{ STAT_ICONS[stat] }}</span>
              {{ STAT_LABELS[stat] }}
            </span>
            
            <span v-if="isCustomStatSelected(stat)" class="absolute top-2 right-2 w-6 h-6 rounded-full bg-hunter-primary text-hunter-bg flex items-center justify-center text-xs font-bold">✓</span>
          </button>
        </div>

        <!-- Selected Stats Summary -->
        <Card v-if="customStats.length > 0" variant="gold" padding="md" class="mb-6 border-hunter-gold/30">
          <h3 class="font-cinzel text-hunter-gold text-lg mb-3">Your Path: <span class="text-hunter-text">{{ customHybridName || 'Select disciplines...' }}</span></h3>
          <p v-if="customHybridDesc" class="text-hunter-textMuted text-sm mb-3">{{ customHybridDesc }}</p>
          <div class="flex flex-wrap gap-2">
            <span v-for="stat in customStats" :key="stat" class="px-3 py-1 rounded-full text-xs font-mono"
              :style="{
                background: `linear-gradient(135deg, ${STAT_COLORS[stat]}20, ${STAT_COLORS[stat]}10)`,
                borderColor: `${STAT_COLORS[stat]}60`,
                color: STAT_COLORS[stat],
                borderWidth: '1px',
                borderStyle: 'solid',
              }">
              {{ STAT_ICONS[stat] }} {{ STAT_LABELS[stat] }}
            </span>
          </div>
          
          <div v-if="customHybridFocus.length > 0" class="mt-4 pt-4 border-t border-hunter-border/30">
            <p class="text-xs font-mono text-hunter-textMuted mb-2">Focus areas:</p>
            <ul class="space-y-1 text-xs text-hunter-textMuted/80">
              <li v-for="(focus, index) in customHybridFocus" :key="index" class="flex items-center gap-2">
                <svg class="w-3 h-3 flex-shrink-0 text-hunter-gold" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
                </svg>
                {{ focus }}
              </li>
            </ul>
          </div>
        </Card>

        <!-- Confirm Button -->
        <div class="flex gap-3">
          <Button
            variant="secondary"
            size="lg"
            class="flex-1 min-h-[52px]"
            @click="backToPresets"
          >
            Back
          </Button>
          <Button
            variant="gold"
            size="lg"
            class="flex-1 min-h-[52px] font-cinzel"
            :disabled="!canConfirmCustom || isTransitioning"
            :loading="isTransitioning"
            @click="confirmCustom"
          >
            Forge Path
          </Button>
        </div>
      </section>

      <!-- Footer Info -->
      <footer class="mt-12 text-center animate-fade-in-up" style="animation-delay: 0.2s;">
        <div class="flex flex-wrap items-center justify-center gap-6 text-hunter-textMuted/60 text-xs font-mono">
          <span>Daily &amp; Scheduled Quests</span>
          <span class="text-hunter-border">•</span>
          <span>Chain Quests &amp; Streaks</span>
          <span class="text-hunter-border">•</span>
          <span>Gates &amp; Shadow Army</span>
          <span class="text-hunter-border">•</span>
          <span>Skill Tree &amp; Rank Progression</span>
          <span class="text-hunter-border">•</span>
          <span>100% Local-First PWA</span>
        </div>
        <p class="mt-4 text-hunter-textMuted/40 text-xs font-mono">
          No accounts. No cloud. Your data never leaves your device.
        </p>
      </footer>
    </main>

    <!-- Entrance Animation Styles -->
    <style>
    @keyframes fade-in-up {
      from { opacity: 0; transform: translateY(20px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .animate-fade-in-up {
      animation: fade-in-up 0.6s ease-out forwards;
      opacity: 0;
    }
    @keyframes float {
      0%, 100% { transform: translateY(0) translateX(0); }
      25% { transform: translateY(-20px) translateX(10px); }
      50% { transform: translateY(10px) translateX(-5px); }
      75% { transform: translateY(-10px) translateX(15px); }
    }
    .animate-float {
      animation: float infinite ease-in-out;
    }
    @keyframes pulse-glow {
      0%, 100% { box-shadow: 0 0 20px rgb(168 85 247 / 0.3), 0 0 40px rgb(168 85 247 / 0.1); }
      50% { box-shadow: 0 0 40px rgb(168 85 247 / 0.5), 0 0 80px rgb(168 85 247 / 0.2); }
    }
    .animate-pulse-glow {
      animation: pulse-glow 1.5s ease-in-out infinite;
    }
    </style>
  </div>
</template>