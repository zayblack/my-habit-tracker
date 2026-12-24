<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useHunterStore } from '../stores/hunter';
import { useHabitsStore } from '../stores/habits';
import { useShadowsStore } from '../stores/shadows';
import { useGatesStore } from '../stores/gates';
import { useSkillsStore } from '../stores/skills';
import { usePersistence } from '../stores/persistence';
import { useNotificationsStore } from '../stores/notifications';
import Button from '../components/ui/Button.vue';
import Card from '../components/ui/Card.vue';
import RankBadge from '../components/ui/RankBadge.vue';

const hunterStore = useHunterStore();
const habitsStore = useHabitsStore();
const shadowsStore = useShadowsStore();
const gatesStore = useGatesStore();
const skillsStore = useSkillsStore();
const persistence = usePersistence();
const notificationsStore = useNotificationsStore();

const showResetConfirm = ref(false);
const showExportModal = ref(false);
const exportData = ref('');

onMounted(() => {
  // Check if PWA is installable
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready.then(() => {
      // PWA is ready
    });
  }
});

async function handleExport() {
  const gatesData = gatesStore.getPersistedState();
  const data = {
    hunter: hunterStore.getPersistedState(),
    habits: habitsStore.habits,
    completions: habitsStore.completions,
    shadows: shadowsStore.shadows,
    gates: gatesData.gates,
    gateProgress: gatesData.progress,
    gateKeys: gatesData.keys,
    skills: skillsStore.getPersistedState(),
    exportedAt: Date.now(),
    version: '1.0.0',
  };
  exportData.value = JSON.stringify(data, null, 2);
  showExportModal.value = true;
}

function handleImport(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const data = JSON.parse(e.target?.result as string);
      
      if (data.hunter) await hunterStore.load(data.hunter);
      if (data.habits) await habitsStore.load(data.habits, data.completions || []);
      if (data.shadows) await shadowsStore.load(data.shadows);
      if (data.gates) {
        gatesStore.load({
          gates: data.gates,
          progress: data.gateProgress || [],
          keys: data.gateKeys || [],
        });
      }
      if (data.skills) skillsStore.load(data.skills);
      
      const gatesData = gatesStore.getPersistedState();
      await persistence.saveAll({
        hunter: hunterStore.getPersistedState(),
        habits: habitsStore.habits,
        completions: habitsStore.completions,
        shadows: shadowsStore.shadows,
        gates: gatesData.gates,
        gateProgress: gatesData.progress,
        gateKeys: gatesData.keys,
        skills: skillsStore.getPersistedState(),
      });
      
      notificationsStore.show('skill_unlock', 'Data imported successfully!');
      location.reload();
    } catch (err) {
      notificationsStore.show('quest_complete', 'Import failed. Invalid file format.');
    }
  };
  reader.readAsText(file);
  (event.target as HTMLInputElement).value = '';
}

function downloadExport() {
  const blob = new Blob([exportData.value], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `solo-leveling-habits-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showExportModal.value = false;
}

async function handleReset() {
  await persistence.clearAll();
  hunterStore.resetHunter();
  habitsStore.habits = [];
  habitsStore.completions = [];
  shadowsStore.shadows = [];
  gatesStore.load({ gates: [], progress: [], keys: [] });
  skillsStore.resetSkills();
  showResetConfirm.value = false;
  notificationsStore.show('skill_unlock', 'All data has been reset. Welcome back, Hunter.');
}

function installPWA() {
  // This would be handled by the PWA plugin's beforeinstallprompt event
  notificationsStore.show('skill_unlock', 'PWA installation is handled by your browser.');
}
</script>

<template>
  <div class="min-h-screen bg-hunter-bg text-hunter-text font-sans">
    <div class="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23a855f7\' fill-opacity=\'0.02\'%3E%3Cpath d=\'M30 0l6 10h10l-8 6 2 10-8-6-8 6 2-10-8-6h10z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-50" />
    </div>
    
    <div class="relative max-w-4xl mx-auto px-4 py-6 pb-safe space-y-6">
      <!-- Header -->
      <header>
        <h1 class="font-cinzel text-3xl sm:text-4xl text-hunter-gold tracking-tighter">System Settings</h1>
        <p class="text-hunter-textMuted font-mono text-sm mt-1">Configure your hunter association profile</p>
      </header>
      
      <!-- Profile Card -->
      <Card variant="glow" padding="lg">
        <div class="flex items-center justify-between flex-wrap gap-4 mb-6">
          <div>
            <h2 class="font-cinzel text-hunter-gold text-xl mb-1">Hunter Profile</h2>
            <p class="text-hunter-textMuted font-mono text-sm">Level {{ hunterStore.state.level }} • {{ hunterStore.state.rank }}-Rank</p>
          </div>
          <RankBadge :rank="hunterStore.state.rank" size="xl" />
        </div>
        
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
          <div class="p-4 bg-hunter-bg border border-hunter-border rounded-xl">
            <p class="font-cinzel text-hunter-gold text-2xl">{{ hunterStore.state.level }}</p>
            <p class="text-hunter-textMuted text-xs font-mono">Level</p>
          </div>
          <div class="p-4 bg-hunter-bg border border-hunter-border rounded-xl">
            <p class="font-cinzel text-hunter-gold text-2xl">{{ hunterStore.formattedTotalXp }}</p>
            <p class="text-hunter-textMuted text-xs font-mono">Total XP</p>
          </div>
          <div class="p-4 bg-hunter-bg border border-hunter-border rounded-xl">
            <p class="font-cinzel text-hunter-gold text-2xl">{{ hunterStore.totalStatPoints }}</p>
            <p class="text-hunter-textMuted text-xs font-mono">Total Stats</p>
          </div>
          <div class="p-4 bg-hunter-bg border border-hunter-border rounded-xl">
            <p class="font-cinzel text-hunter-gold text-2xl">{{ shadowsStore.totalShadows }}</p>
            <p class="text-hunter-textMuted text-xs font-mono">Shadows</p>
          </div>
        </div>
      </Card>
      
      <!-- Data Management -->
      <Card padding="lg">
        <h2 class="font-cinzel text-hunter-gold text-xl mb-4">Data Management</h2>
        <div class="space-y-3">
          <div class="flex items-center justify-between p-4 bg-hunter-bg border border-hunter-border rounded-xl">
            <div>
              <p class="font-mono text-hunter-text">Export Data</p>
              <p class="text-hunter-textMuted text-sm">Download all your hunter data as JSON</p>
            </div>
            <Button variant="secondary" @click="handleExport">
              <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Export
            </Button>
          </div>
          
          <div class="flex items-center justify-between p-4 bg-hunter-bg border border-hunter-border rounded-xl">
            <div>
              <p class="font-mono text-hunter-text">Import Data</p>
              <p class="text-hunter-textMuted text-sm">Restore from a previously exported JSON file</p>
            </div>
            <label class="cursor-pointer">
              <input type="file" accept=".json" @change="handleImport" class="sr-only" />
              <Button variant="secondary">
                <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                Import
              </Button>
            </label>
          </div>
          
          <div class="flex items-center justify-between p-4 bg-hunter-red/10 border border-hunter-red/30 rounded-xl">
            <div>
              <p class="font-mono text-hunter-red">Reset All Data</p>
              <p class="text-hunter-textMuted text-sm">Permanently delete all progress (cannot be undone)</p>
            </div>
            <Button variant="danger" @click="showResetConfirm = true">Reset</Button>
          </div>
        </div>
      </Card>
      
      <!-- PWA Settings -->
      <Card padding="lg">
        <h2 class="font-cinzel text-hunter-gold text-xl mb-4">Progressive Web App</h2>
        <div class="space-y-3">
          <div class="flex items-center justify-between p-4 bg-hunter-bg border border-hunter-border rounded-xl">
            <div>
              <p class="font-mono text-hunter-text">Install as App</p>
              <p class="text-hunter-textMuted text-sm">Add to home screen for offline access</p>
            </div>
            <Button variant="primary" @click="installPWA">
              <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
              Install
            </Button>
          </div>
          
          <div class="flex items-center justify-between p-4 bg-hunter-bg border border-hunter-border rounded-xl">
            <div>
              <p class="font-mono text-hunter-text">Offline Support</p>
              <p class="text-hunter-textMuted text-sm">Data stored locally in IndexedDB</p>
            </div>
            <span class="flex items-center gap-2 text-hunter-primary font-mono text-sm">
              <span class="w-2 h-2 rounded-full bg-hunter-primary animate-pulse"></span>
              Active
            </span>
          </div>
        </div>
      </Card>
      
      <!-- About -->
      <Card padding="lg" class="border-hunter-border/50 text-center">
        <h2 class="font-cinzel text-hunter-gold text-xl mb-2">Solo Leveling Habit Tracker</h2>
        <p class="text-hunter-textMuted text-sm mb-4">Version 1.0.0</p>
        <p class="text-hunter-textMuted/70 text-xs font-mono">
          "The weak don't get to choose how they die."
        </p>
        <div class="mt-4 pt-4 border-t border-hunter-border/30">
          <p class="text-hunter-textMuted/50 text-xs">
            Built with Vue 3, TypeScript, Tailwind CSS, and Pinia
          </p>
        </div>
      </Card>
    </div>
    
    <!-- Reset Confirmation Modal -->
    <div v-if="showResetConfirm" class="fixed inset-0 z-50 flex items-center justify-center p-4" @click="showResetConfirm = false">
      <div class="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div class="relative bg-hunter-card border border-hunter-red/50 rounded-2xl p-6 max-w-md w-full shadow-glow-red" @click.stop>
        <h3 class="font-cinzel text-hunter-red text-xl mb-2">Confirm Reset</h3>
        <p class="text-hunter-textMuted mb-6">This will permanently delete all your progress: level, stats, quests, completions, and shadows. This cannot be undone.</p>
        <div class="flex gap-3">
          <Button variant="danger" class="flex-1" @click="handleReset">Yes, Reset Everything</Button>
          <Button variant="secondary" class="flex-1" @click="showResetConfirm = false">Cancel</Button>
        </div>
      </div>
    </div>
    
    <!-- Export Modal -->
    <div v-if="showExportModal" class="fixed inset-0 z-50 flex items-center justify-center p-4" @click="showExportModal = false">
      <div class="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div class="relative bg-hunter-card border border-hunter-border rounded-2xl p-6 max-w-2xl w-full max-h-[70vh] overflow-hidden" @click.stop>
        <div class="flex items-center justify-between mb-4">
          <h3 class="font-cinzel text-hunter-gold text-xl">Export Data</h3>
          <Button variant="ghost" size="sm" @click="showExportModal = false">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </Button>
        </div>
        <textarea
          v-model="exportData"
          readonly
          class="w-full h-96 bg-hunter-bg border border-hunter-border rounded-lg p-4 font-mono text-xs text-hunter-text resize-none"
        />
        <div class="flex gap-3 mt-4">
          <Button variant="primary" class="flex-1" @click="downloadExport">
            <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Download JSON
          </Button>
          <Button variant="secondary" class="flex-1" @click="showExportModal = false">Close</Button>
        </div>
      </div>
    </div>
  </div>
</template>