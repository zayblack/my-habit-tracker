<script setup lang="ts">
import { onMounted, computed, watch } from 'vue';
import { RouterView, useRouter } from 'vue-router';
import { useHunterStore } from './stores/hunter';
import { useHabitsStore } from './stores/habits';
import { useShadowsStore } from './stores/shadows';
import { useGatesStore } from './stores/gates';
import { useSkillsStore } from './stores/skills';
import { useAnimationStore } from './stores/animations';
import { usePersistence } from './stores/persistence';
import { useSFX } from './stores';
import NotificationContainer from './components/ui/NotificationContainer.vue';
import ToastContainer from './components/animations/ToastContainer.vue';
import LevelUpModal from './components/animations/LevelUpModal.vue';
import './assets/main.css';

const router = useRouter();
const hunterStore = useHunterStore();
const habitsStore = useHabitsStore();
const shadowsStore = useShadowsStore();
const gatesStore = useGatesStore();
const skillsStore = useSkillsStore();
const animationStore = useAnimationStore();
const persistence = usePersistence();
const sfx = useSFX();

const currentRoute = computed(() => router.currentRoute.value.name);

// Debounced autosave so every state change (XP, completions, gates, skills...) persists
let persistenceReady = false;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function scheduleSave() {
  if (!persistenceReady) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    persistence.saveAll({
      hunter: hunterStore.getPersistedState(),
      habits: habitsStore.habits,
      completions: habitsStore.completions,
      shadows: shadowsStore.shadows,
      gates: gatesStore.getPersistedState().gates,
      gateProgress: gatesStore.getPersistedState().progress,
      gateKeys: gatesStore.getPersistedState().keys,
      skills: skillsStore.getPersistedState(),
    }).catch((err) => console.error('Autosave failed:', err));
  }, 150);
}

watch(
  () => [
    hunterStore.state,
    habitsStore.habits,
    habitsStore.completions,
    shadowsStore.shadows,
    gatesStore.gates,
    gatesStore.gateProgress,
    gatesStore.gateKeys,
    skillsStore.unlockedSkills,
    skillsStore.allocatedPoints,
  ],
  scheduleSave,
  { deep: true }
);

const navItems = [
  { name: 'Dashboard', route: 'dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
  { name: 'Quests', route: 'quests', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4' },
  { name: 'Gates', route: 'gates', icon: 'M13 2V6a2 2 0 01-2 2H7a2 2 0 01-2-2V2m0 0V1a1 1 0 00-1 1v1m0 0v1a2 2 0 01-2 2h2m-2-2h10a1 1 0 011 1v1m0 0v1a2 2 0 01-2 2H5m14 0v10a2 2 0 01-2 2H7a2 2 0 01-2-2V2m0 0V1a1 1 0 00-1 1v1m0 0v1a2 2 0 01-2 2h2m-2-2h10a1 1 0 011 1v1m0 0v1a2 2 0 01-2 2H5m14 0v10a2 2 0 01-2 2H7a2 2 0 01-2-2V2m0 0V1a1 1 0 00-1 1v1m0 0v1a2 2 0 01-2 2h2' },
  { name: 'Shadows', route: 'shadows', icon: 'M13 10V3L4 14h7v7l9-11h-7z' },
  { name: 'Profile', route: 'profile', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
  { name: 'Skills', route: 'skills', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z' },
  { name: 'Analytics', route: 'analytics', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 012-2V9a2 2 0 00-2-2h-2z' },
  { name: 'Settings', route: 'settings', icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-1.066 2.573c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 001.066-2.573c-.94-1.543-.826 3.31-2.37-2.37a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 001.066-2.573c-.94-1.543-.826 3.31-2.37-2.37.996.608 2.296.07 2.572-1.065z' },
];

onMounted(async () => {
  // Initialize SFX on first user interaction
  sfx.initAudio();
  
  // Load all data
  await Promise.all([
    hunterStore.load(),
    habitsStore.load(),
    shadowsStore.load(),
    gatesStore.load(),
  ]);
  
  const data = await persistence.loadAll();
  if (data.hunter) hunterStore.load(data.hunter);
  if (data.habits.length) habitsStore.load(data.habits, data.completions);
  if (data.shadows.length) shadowsStore.load(data.shadows);
  if (data.gates) gatesStore.load({
    gates: data.gates,
    progress: data.gateProgress || [],
    keys: data.gateKeys || [],
  });
  if (data.skills) skillsStore.load(data.skills);
  
  gatesStore.initializeGates();

  // Start autosaving after initial data is loaded, and persist any gates spawned above
  persistenceReady = true;
  scheduleSave();
  
  // Register service worker for PWA (base-aware for GitHub Pages)
  if ('serviceWorker' in navigator) {
    try {
      const swUrl = `${import.meta.env.BASE_URL}sw.js`;
      await navigator.serviceWorker.register(swUrl, { scope: import.meta.env.BASE_URL });
    } catch (err) {
      console.log('SW registration failed:', err);
    }
  }
});
</script>

<template>
  <div class="min-h-screen bg-hunter-bg flex">
    <!-- Desktop Sidebar (lg+) -->
    <aside class="hidden lg:block fixed left-0 top-0 bottom-0 w-64 bg-hunter-card/95 backdrop-blur-xl border-r border-hunter-border z-40 flex flex-col">
      <div class="p-4 border-b border-hunter-border">
        <h1 class="font-cinzel text-hunter-gold text-xl tracking-tighter">Hunter System</h1>
        <p class="text-hunter-textMuted text-xs font-mono mt-0.5">Solo Leveling Tracker</p>
      </div>
      
      <nav class="flex-1 px-3 py-4 overflow-y-auto" aria-label="Main navigation">
        <ul class="space-y-1">
          <li v-for="item in navItems" :key="item.name">
            <router-link
              :to="{ name: item.route }"
              class="flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 min-h-[56px]
                text-hunter-textMuted
                hover:text-hunter-primary
                hover:bg-hunter-primary/10
                data-[active]:text-hunter-gold
                data-[active]:bg-hunter-gold/10
                touch-manipulation
                focus:outline-none focus:ring-2 focus:ring-hunter-primary/50 focus:ring-offset-2 focus:ring-offset-hunter-bg"
              :data-active="currentRoute === item.route"
            >
              <svg class="w-6 h-6 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" :d="item.icon" />
              </svg>
              <span class="font-mono text-sm uppercase tracking-wider">{{ item.name }}</span>
            </router-link>
          </li>
        </ul>
      </nav>
      
      <div class="p-4 border-t border-hunter-border">
        <p class="text-xs font-mono text-hunter-textMuted text-center">v1.0.0</p>
      </div>
    </aside>

    <!-- Mobile Bottom Nav -->
    <nav class="lg:hidden fixed bottom-0 left-0 right-0 bg-hunter-card/95 backdrop-blur-xl border-t border-hunter-border z-40 fixed-bottom-safe" aria-label="Main navigation">
      <div class="px-2 py-2">
        <div class="flex gap-1 overflow-x-auto scroll-snap-x snap-mandatory pb-2 scrollbar-hide" style="scroll-snap-type: x mandatory; -webkit-overflow-scrolling: touch;">
          <router-link
            v-for="item in navItems"
            :key="item.name"
            :to="{ name: item.route }"
            class="flex flex-col items-center gap-1.5 px-4 py-3 rounded-xl transition-all duration-200 min-h-[56px] min-w-[56px] shrink-0 snap-center
              text-hunter-textMuted
              hover:text-hunter-primary
              hover:bg-hunter-primary/10
              data-[active]:text-hunter-gold
              data-[active]:bg-hunter-gold/10
              touch-manipulation
              focus:outline-none focus:ring-2 focus:ring-hunter-primary/50 focus:ring-offset-2 focus:ring-offset-hunter-bg"
            :data-active="currentRoute === item.route"
          >
            <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" :d="item.icon" />
            </svg>
            <span class="text-xs font-mono uppercase tracking-wider">{{ item.name }}</span>
          </router-link>
        </div>
      </div>
    </nav>

    <!-- Main Content -->
    <main class="flex-1 lg:ml-64 min-w-0">
      <RouterView />
    </main>
    
    <!-- Notifications -->
    <NotificationContainer />
    
    <!-- Animations -->
    <ToastContainer />
    <LevelUpModal v-model="animationStore.levelUpAnim" />
  </div>
</template>