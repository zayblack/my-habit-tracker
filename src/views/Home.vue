<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useHunterStore } from '../stores/hunter';
import { useBonusQuestsStore } from '../stores/bonusQuests';
import { useNotificationsStore } from '../stores/notifications';
import { useSFX } from '../composables/useSFX';
import Button from '../components/ui/Button.vue';
import type { StatType } from '../types';
import { STAT_LABELS, STAT_ICONS, STAT_COLORS } from '../types';

const router = useRouter();
const hunterStore = useHunterStore();
const bonusQuestsStore = useBonusQuestsStore();
const notificationsStore = useNotificationsStore();
const sfx = useSFX();

const selectedPath = ref<StatType | null>(null);
const isTransitioning = ref(false);

const isPathSelected = (stat: StatType) => selectedPath.value === stat;
const isSelectedAndTransitioning = computed(() => isTransitioning.value && selectedPath.value !== null);

const paths: { stat: StatType; title: string; description: string; focus: string[] }[] = [
  {
    stat: 'STR',
    title: 'The Warrior\'s Path',
    description: 'Build physical strength through consistent training. Focus on bodyweight exercises, resistance training, and progressive overload.',
    focus: ['Push-ups, squats, planks', 'Weight training sessions', 'Active recovery & mobility'],
  },
  {
    stat: 'AGI',
    title: 'The Assassin\'s Path',
    description: 'Develop speed, coordination, and explosive movement. Sprint drills, footwork, and mobility flows.',
    focus: ['Sprint intervals & agility ladders', 'Balance & coordination drills', 'Sport-specific footwork'],
  },
  {
    stat: 'INT',
    title: 'The Mage\'s Path',
    description: 'Sharpen your mind through deliberate practice. Deep study blocks, skill acquisition, and knowledge synthesis.',
    focus: ['Focused study sessions', 'Reading & note-taking', 'Practice & skill drills'],
  },
  {
    stat: 'VIT',
    title: 'The Tank\'s Path',
    description: 'Fortify your body\'s foundation. Sleep discipline, hydration, nutrition, and endurance conditioning.',
    focus: ['Consistent sleep schedule', 'Hydration & nutrition tracking', 'Steady-state cardio'],
  },
  {
    stat: 'SENSE',
    title: 'The Ranger\'s Path',
    description: 'Heighten awareness and mental clarity. Mindfulness, meditation, and sensory grounding practices.',
    focus: ['Breath awareness & meditation', 'Body scanning & grounding', 'Observation exercises'],
  },
];

async function choosePath(stat: StatType) {
  if (isTransitioning.value) return;
  
  isTransitioning.value = true;
  selectedPath.value = stat;
  sfx.play.click();
  
  // Brief pause for visual feedback
  await new Promise(resolve => setTimeout(resolve, 300));
  
  // Set the focus category in bonus quests store
  bonusQuestsStore.toggleFocus(stat);
  
  // Create starter quests for this path
  await createStarterQuests(stat);
  
  // Initialize hunter if this is a fresh start
  if (hunterStore.state.level === 1 && hunterStore.state.totalXp === 0) {
    notificationsStore.show(
      'system',
      'Welcome, Hunter',
      `You have chosen the ${STAT_LABELS[stat]} path. Your journey begins now.`,
    );
  }
  
  isTransitioning.value = false;
  router.push({ name: 'dashboard' });
}

async function createStarterQuests(stat: StatType) {
  const { useHabitsStore } = await import('../stores/habits');
  const habitsStore = useHabitsStore();
  
  // Check if user already has quests
  if (habitsStore.habits.length > 0) return;
  
  const starterQuests = getStarterQuests(stat);
  
  for (const quest of starterQuests) {
    habitsStore.createHabit(quest);
  }
  
  notificationsStore.show(
    'quest_complete',
    'Starter Quests Added',
    `${starterQuests.length} ${STAT_LABELS[stat]} quests have been added to your log.`,
  );
}

function getStarterQuests(stat: StatType) {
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
  
  return baseQuests[stat].map(q => ({
    name: q.name,
    description: q.description,
    difficulty: q.difficulty,
    frequency: q.frequency,
    stat,
    deadline: null,
    chainLength: null,
  }));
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
      <header class="text-center mb-12 animate-fade-in-up">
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

      <!-- Path Selection -->
      <section class="w-full max-w-5xl animate-fade-in-up" style="animation-delay: 0.1s;">
        <div class="text-center mb-8">
          <h2 class="font-cinzel text-hunter-gold text-2xl sm:text-3xl mb-2">Choose Your Path</h2>
          <p class="text-hunter-textMuted font-mono text-sm">Your primary focus determines starter quests and bonus quest eligibility.</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <article
            v-for="path in paths"
            :key="path.stat"
            class="group relative bg-hunter-card/50 border border-hunter-border/50 rounded-2xl p-5 hover:border-hunter-primary/50 transition-all duration-300 cursor-pointer"
            :class="[
              isPathSelected(path.stat)
                ? 'border-hunter-primary shadow-glow-purple ring-2 ring-hunter-primary/30 scale-[1.02]'
                : '',
              isSelectedAndTransitioning && isPathSelected(path.stat)
                ? 'animate-pulse-glow'
                : ''
            ]"
            @click="choosePath(path.stat)"
            @keydown.enter="choosePath(path.stat)"
            @keydown.space.prevent="choosePath(path.stat)"
            tabindex="0"
            role="button"
            :aria-pressed="isPathSelected(path.stat)"
            :aria-label="`Choose ${path.title}`"
          >
            <!-- Stat Icon -->
            <div class="absolute top-4 right-4 w-14 h-14 rounded-xl flex items-center justify-center text-2xl opacity-10 group-hover:opacity-30 transition-opacity"
              :style="{ background: `linear-gradient(135deg, ${STAT_COLORS[path.stat]}30, transparent)` }"
              aria-hidden="true">
              {{ STAT_ICONS[path.stat] }}
            </div>

            <!-- Stat Badge -->
            <div class="mb-4">
              <span class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-mono uppercase tracking-wider"
                :style="{
                  background: `linear-gradient(135deg, ${STAT_COLORS[path.stat]}20, ${STAT_COLORS[path.stat]}10)`,
                  borderColor: `${STAT_COLORS[path.stat]}60`,
                  color: STAT_COLORS[path.stat],
                }">
                <span class="text-lg">{{ STAT_ICONS[path.stat] }}</span>
                {{ STAT_LABELS[path.stat] }}
              </span>
            </div>

            <!-- Title -->
            <h3 class="font-cinzel text-hunter-text text-lg mb-2">{{ path.title }}</h3>
            
            <!-- Description -->
            <p class="text-hunter-textMuted text-sm mb-4 leading-relaxed">{{ path.description }}</p>

            <!-- Focus Areas -->
            <ul class="space-y-1.5 mb-5 text-xs">
              <li v-for="(focus, index) in path.focus" :key="index" class="flex items-center gap-2 text-hunter-textMuted/80">
                <svg class="w-3 h-3 flex-shrink-0" :style="{ color: STAT_COLORS[path.stat] }" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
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
              :disabled="isSelectedAndTransitioning && !isPathSelected(path.stat)"
              :loading="isSelectedAndTransitioning && isPathSelected(path.stat)"
            >
              <span v-if="isPathSelected(path.stat)">Path Chosen</span>
              <span v-else>Choose This Path</span>
            </Button>
          </article>
        </div>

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