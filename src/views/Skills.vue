<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { useSkillsStore } from '../stores/skills';
import { useHunterStore } from '../stores/hunter';
import SkillTree from '../components/skills/SkillTree.vue';
import SkillPanel from '../components/skills/SkillPanel.vue';
import Card from '../components/ui/Card.vue';
import RankBadge from '../components/ui/RankBadge.vue';
import type { Skill, SkillBranch, SkillTier } from '../types/skills';
import { useDialog } from '../composables/useDialog';

const skillsStore = useSkillsStore();
const hunterStore = useHunterStore();

const selectedBranch = ref<SkillBranch>('STR');
const showDetails = ref<Skill | null>(null);
const selectedTier = ref<SkillTier | 'All'>('All');
const dialogRef = ref<HTMLElement | null>(null);

// Render the details panel inline on desktop and as a dialog on smaller screens,
// so only one SkillPanel instance exists at a time.
const desktopQuery = window.matchMedia('(min-width: 1024px)');
const isDesktop = ref(desktopQuery.matches);

function handleDesktopChange(event: MediaQueryListEvent) {
  isDesktop.value = event.matches;
}

const branches: SkillBranch[] = ['STR', 'AGI', 'INT', 'VIT', 'SENSE'];
const tiers: (SkillTier | 'All')[] = ['All', 1, 2, 3, 4];

const branchNames: Record<SkillBranch, string> = {
  STR: 'Strength',
  AGI: 'Agility',
  INT: 'Intelligence',
  VIT: 'Vitality',
  SENSE: 'Sense',
};

const branchIcons: Record<SkillBranch, string> = {
  STR: '💪',
  AGI: '⚡',
  INT: '🧠',
  VIT: '❤️',
  SENSE: '👁️',
};

const branchColors: Record<SkillBranch, string> = {
  STR: '#ef4444',
  AGI: '#22c55e',
  INT: '#3b82f6',
  VIT: '#f59e0b',
  SENSE: '#a855f7',
};

onMounted(() => {
  desktopQuery.addEventListener('change', handleDesktopChange);
});

onUnmounted(() => {
  desktopQuery.removeEventListener('change', handleDesktopChange);
});

function selectBranch(branch: SkillBranch) {
  selectedBranch.value = branch;
}

function selectTier(tier: SkillTier | 'All') {
  selectedTier.value = tier;
}

function handleSkillClick(skill: Skill) {
  showDetails.value = skill;
}

function closeDetails() {
  showDetails.value = null;
}

function unlockSelected() {
  if (!showDetails.value) return;
  skillsStore.unlockSkill(showDetails.value.id);
  closeDetails();
}

function branchPercent(branch: SkillBranch): number {
  const progress = skillsStore.branchProgress[branch];
  if (!progress || progress.total === 0) return 0;
  return Math.round((progress.unlocked / progress.total) * 100);
}

useDialog({
  open: () => !isDesktop.value && showDetails.value !== null,
  dialogRef,
  onClose: closeDetails,
});
</script>

<template>
  <div class="min-h-screen bg-hunter-bg text-hunter-text font-sans">
    <div class="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23a855f7\' fill-opacity=\'0.02\'%3E%3Cpath d=\'M30 0l6 10h10l-8 6 2 10-8-6-8 6 2-10-8-6h10z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-50" />
    </div>

    <div class="relative max-w-6xl mx-auto px-4 py-6 pb-safe space-y-6">
      <!-- Header -->
      <header class="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 class="font-cinzel text-3xl sm:text-4xl text-hunter-gold tracking-tighter">Skill Tree</h1>
          <p class="text-hunter-textMuted font-mono text-sm mt-1">Allocate stat points to unlock powerful abilities</p>
        </div>
        <div class="flex items-center gap-4">
          <RankBadge :rank="hunterStore.state.rank" size="lg" />
          <div class="text-right">
            <p class="font-cinzel text-hunter-gold text-xl">{{ hunterStore.state.statPoints }}</p>
            <p class="text-hunter-textMuted text-xs font-mono">Available Points</p>
          </div>
        </div>
      </header>

      <!-- Branch Selector -->
      <Card padding="md" class="border-hunter-border/50">
        <div class="flex flex-wrap gap-2" role="group" aria-label="Skill branches">
          <button
            v-for="branch in branches"
            :key="branch"
            type="button"
            @click="selectBranch(branch)"
            :aria-pressed="selectedBranch === branch"
            class="flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl transition-all duration-200 font-mono text-sm"
            :class="selectedBranch === branch
              ? 'bg-hunter-primary/20 text-hunter-primary border border-hunter-primary shadow-glow-purple'
              : 'text-hunter-textMuted hover:text-hunter-text hover:bg-hunter-border/50 border border-transparent'"
          >
            <span class="text-lg" aria-hidden="true">{{ branchIcons[branch] }}</span>
            <span>{{ branchNames[branch] }}</span>
            <span class="text-xs font-mono bg-hunter-bg px-2 py-0.5 rounded flex items-center gap-1">
              <span class="font-cinzel tabular-nums">{{ skillsStore.branchProgress[branch]?.unlocked || 0 }}</span>
              <span class="opacity-60">/</span>
              <span class="tabular-nums">{{ skillsStore.branchProgress[branch]?.total || 0 }}</span>
            </span>
          </button>
        </div>
      </Card>

      <!-- Tier Filter -->
      <Card padding="md" class="border-hunter-border/50">
        <div class="flex flex-wrap items-center gap-2" role="group" aria-labelledby="tier-filter-label">
          <span id="tier-filter-label" class="text-xs font-mono text-hunter-textMuted uppercase tracking-wider mr-2">Filter by Tier:</span>
          <button
            v-for="tier in tiers"
            :key="tier"
            type="button"
            @click="selectTier(tier)"
            :aria-pressed="selectedTier === tier"
            class="px-4 py-2.5 min-h-[44px] text-xs font-mono rounded-full border transition-all duration-200"
            :class="selectedTier === tier
              ? 'border-hunter-primary bg-hunter-primary/10 text-hunter-primary shadow-glow-purple'
              : 'border-hunter-border text-hunter-textMuted hover:border-hunter-primary/50'"
          >
            {{ tier === 'All' ? 'All' : 'Tier ' + tier }}
          </button>
        </div>
      </Card>

      <!-- Main Content -->
      <div class="grid lg:grid-cols-[1fr_380px] gap-6">
        <!-- Skill Tree Visualization -->
        <div class="lg:col-span-1">
          <Card padding="lg" class="min-h-[600px]">
            <SkillTree
              :branch="selectedBranch"
              :tier-filter="selectedTier"
              @skill-click="handleSkillClick"
            />
          </Card>
        </div>

        <!-- Skill Details Panel (desktop only; mobile uses the dialog below) -->
        <div v-if="isDesktop" class="lg:col-span-1">
          <SkillPanel
            v-if="showDetails"
            :skill="showDetails"
            :can-unlock="skillsStore.canUnlockSkill(showDetails.id)"
            :is-unlocked="skillsStore.isUnlocked(showDetails.id)"
            :available-points="skillsStore.availablePoints"
            @unlock="unlockSelected"
            @close="closeDetails"
          />

          <div v-else class="text-center py-12 text-hunter-textMuted">
            <div class="text-6xl mb-4" aria-hidden="true">🧬</div>
            <p class="font-cinzel text-hunter-gold text-xl mb-2">Select a Skill</p>
            <p>Click on any skill node to view details and unlock</p>
          </div>
        </div>
      </div>

      <!-- Branch Progress Summary -->
      <Card padding="lg">
        <h3 class="font-cinzel text-hunter-gold text-lg mb-4">Branch Mastery</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div
            v-for="branch in branches"
            :key="branch"
            class="bg-hunter-bg border border-hunter-border/50 rounded-xl p-4 text-center"
          >
            <div class="flex items-center justify-center gap-2 mb-2">
              <span class="text-2xl" aria-hidden="true">{{ branchIcons[branch] }}</span>
              <span class="font-cinzel text-hunter-gold">{{ branchNames[branch] }}</span>
            </div>
            <div
              class="h-2 bg-hunter-bg border border-hunter-border rounded-full overflow-hidden mb-2"
              role="progressbar"
              :aria-label="`${branchNames[branch]} mastery`"
              aria-valuemin="0"
              aria-valuemax="100"
              :aria-valuenow="branchPercent(branch)"
            >
              <div
                class="h-full rounded-full transition-all duration-1000"
                :style="{
                  width: `${branchPercent(branch)}%`,
                  background: `linear-gradient(90deg, ${branchColors[branch]}, ${branchColors[branch]}dd)`,
                }"
              />
            </div>
            <p class="text-xs font-mono text-hunter-textMuted flex items-center justify-center gap-1">
              <span class="font-cinzel tabular-nums">{{ skillsStore.branchProgress[branch]?.unlocked || 0 }}</span>
              <span class="opacity-60">/</span>
              <span class="tabular-nums">{{ skillsStore.branchProgress[branch]?.total || 0 }}</span>
              <span>skills</span>
            </p>
          </div>
        </div>
      </Card>
    </div>

    <!-- Skill Detail Dialog (mobile / tablet) -->
    <Transition name="modal-fade">
      <div v-if="!isDesktop && showDetails" class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div class="absolute inset-0 bg-black/70 backdrop-blur-sm" aria-hidden="true" @click="closeDetails" />
        <div
          ref="dialogRef"
          role="dialog"
          aria-modal="true"
          aria-labelledby="skill-detail-title"
          tabindex="-1"
          class="relative w-full max-w-lg max-h-[85vh] overflow-y-auto p-4 sm:p-6 bg-hunter-card border border-hunter-border rounded-2xl shadow-2xl animate-modal-in"
        >
          <SkillPanel
            :skill="showDetails"
            :can-unlock="skillsStore.canUnlockSkill(showDetails.id)"
            :is-unlocked="skillsStore.isUnlocked(showDetails.id)"
            :available-points="skillsStore.availablePoints"
            @unlock="unlockSelected"
            @close="closeDetails"
          />
        </div>
      </div>
    </Transition>
  </div>
</template>
