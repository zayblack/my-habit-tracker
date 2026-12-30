<script setup lang="ts">
import { computed, ref } from 'vue';
import { useGatesStore } from '../stores/gates';
import { useHunterStore } from '../stores/hunter';
import Card from '../components/ui/Card.vue';
import Button from '../components/ui/Button.vue';
import RankBadge from '../components/ui/RankBadge.vue';
import GateCard from '../components/gates/GateCard.vue';
import CompletedGateCard from '../components/gates/CompletedGateCard.vue';
import ObjectiveRow from '../components/gates/ObjectiveRow.vue';
import type { Gate, GateType, GateReward } from '../types';
import { getTypeIcon } from '../types/gates';
import { useDialog } from '../composables/useDialog';
import { currentTime, refreshClock } from '../composables/useClock';

const gatesStore = useGatesStore();
const hunterStore = useHunterStore();

const selectedType = ref<'All' | GateType>('All');
const showGateDetail = ref<Gate | null>(null);
const dialogRef = ref<HTMLElement | null>(null);

const types: ('All' | GateType)[] = ['All', 'daily', 'weekly', 'special', 'boss'];

const filteredGates = computed(() => {
  let gates = gatesStore.activeGates;
  const type = selectedType.value;
  if (type !== 'All') {
    gates = gates.filter(g => g.type === type);
  }
  return gates;
});

const completedGates = computed(() => gatesStore.completedGates);

const canEnter = computed(() => {
  if (!showGateDetail.value) return false;
  return gatesStore.canEnterGate(showGateDetail.value);
});

const currentTypeIcon = computed(() => {
  const type = selectedType.value;
  return type === 'All' ? '🚪' : getTypeIcon(type);
});

function selectType(type: 'All' | GateType) {
  selectedType.value = type;
}

function openGateDetail(gate: Gate) {
  showGateDetail.value = gate;
}

function closeGateDetail() {
  showGateDetail.value = null;
}

function enterGate(gate: Gate) {
  if (gatesStore.enterGate(gate.id)) {
    closeGateDetail();
  } else {
    // Requirements/cooldown may have changed since render; force a fresh evaluation
    refreshClock();
  }
}

function useSpecialGateKey() {
  gatesStore.useGateKeyForSpecial();
}

function summonBossGate() {
  gatesStore.spawnBossGate();
}

function claimRewards(gate: Gate) {
  gatesStore.claimRewards(gate.id);
  closeGateDetail();
}

useDialog({
  open: () => showGateDetail.value !== null,
  dialogRef,
  onClose: closeGateDetail,
});

function formatTimeRemaining(ms: number): string {
  if (ms <= 0) return 'Expired';
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function getProgressPercent(gate: Gate): number {
  const progress = gatesStore.gateProgress.find(p => p.gateId === gate.id);
  if (!progress) return 0;
  const completed = progress.objectives.filter(o => o.current >= o.target).length;
  return (completed / progress.objectives.length) * 100;
}

function getRewardIcon(type: GateReward['type']): string {
  const icons: Record<string, string> = {
    xp: '✨',
    stat_points: '📊',
    gate_key: '🔑',
    shadow_fragment: '👻',
    cosmetic: '🎖️',
    streak_freeze: '❄️',
    xp_potion: '🧪',
  };
  return icons[type] || '🎁';
}
</script>

<template>
  <div class="min-h-screen bg-hunter-bg text-hunter-text font-sans">
    <div class="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23f59e0b\' fill-opacity=\'0.02\'%3E%3Cpath d=\'M30 0l6 10h10l-8 6 2 10-8-6-8 6 2-10-8-6h10z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-50" />
    </div>
    
    <div class="relative max-w-4xl mx-auto px-4 py-6 pb-safe space-y-6">
      <!-- Header -->
      <header class="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 class="font-cinzel text-3xl sm:text-4xl text-hunter-gold tracking-tighter">Gates & Dungeons</h1>
          <p class="text-hunter-textMuted font-mono text-sm mt-1">Enter the gates, complete trials, claim rewards</p>
        </div>
        <div class="flex items-center gap-4">
          <div class="flex items-center gap-2 bg-hunter-bg border border-hunter-border rounded-xl px-4 py-2">
            <span class="text-2xl" aria-hidden="true">🔑</span>
            <div>
              <p class="font-cinzel text-hunter-gold text-lg">{{ gatesStore.totalGateKeys }}</p>
              <p class="text-hunter-textMuted text-xs font-mono">Gate Keys</p>
            </div>
          </div>
          <RankBadge :rank="hunterStore.state.rank" size="md" />
        </div>
      </header>

      <!-- Summon Actions -->
      <Card v-if="gatesStore.canUseSpecialKey || gatesStore.canSummonBossGate" padding="md" class="border-hunter-border/50">
        <div class="flex flex-wrap items-center gap-3">
          <Button
            v-if="gatesStore.canUseSpecialKey"
            variant="gold"
            size="sm"
            @click="useSpecialGateKey"
          >
            <span aria-hidden="true" class="mr-1.5">🔑</span>
            Use Gate Key ({{ gatesStore.totalGateKeys }})
          </Button>
          <Button
            v-if="gatesStore.canSummonBossGate"
            variant="danger"
            size="sm"
            @click="summonBossGate"
          >
            <span aria-hidden="true" class="mr-1.5">👑</span>
            Enter Boss Gate
          </Button>
          <p class="text-hunter-textMuted text-xs font-mono">Spend a key to open a special gate, or challenge the boss when you qualify.</p>
        </div>
      </Card>

      <!-- Type Filter -->
      <Card padding="md" class="border-hunter-border/50">
        <div class="flex flex-wrap gap-2">
          <button
            v-for="type in types"
            :key="type"
            type="button"
            @click="selectType(type)"
            :aria-pressed="selectedType === type"
            class="px-4 py-2.5 min-h-[44px] text-sm font-mono rounded-xl transition-all duration-200"
            :class="selectedType === type
              ? 'bg-hunter-primary/20 text-hunter-primary border border-hunter-primary shadow-glow-gold'
              : 'text-hunter-textMuted hover:text-hunter-text hover:bg-hunter-border/50 border border-hunter-border/50'"
          >
            <span class="flex items-center gap-1.5">
              <span aria-hidden="true">{{ type === 'All' ? '🚪' : getTypeIcon(type) }}</span>
              <span>{{ type === 'All' ? 'All' : type.charAt(0).toUpperCase() + type.slice(1) }}</span>
            </span>
          </button>
        </div>
      </Card>

      <!-- Active Gates -->
      <div v-if="filteredGates.length === 0" class="text-center py-12">
        <Card variant="glow" padding="lg" class="max-w-md mx-auto">
          <div class="text-6xl mb-4" aria-hidden="true">{{ currentTypeIcon }}</div>
          <p class="text-hunter-textMuted mb-6">
            Gates spawn daily and weekly. Check back tomorrow for new gates!
          </p>
          <p class="text-hunter-textMuted/50 text-sm font-mono">
            "The gate opens only for those who seek it."
          </p>
        </Card>
      </div>

      <div v-else class="space-y-4">
        <GateCard
          v-for="gate in filteredGates"
          :key="gate.id"
          :gate="gate"
          :progress-percent="getProgressPercent(gate)"
          :time-remaining="gate.expiresAt - currentTime()"
          :can-enter="gatesStore.canEnterGate(gate)"
          @click="openGateDetail(gate)"
          @enter="enterGate(gate)"
        />
      </div>

      <!-- Completed Gates History -->
      <div v-if="completedGates.length > 0" class="space-y-4">
        <h2 class="font-cinzel text-hunter-gold text-xl mb-4">Cleared Gates</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <CompletedGateCard
            v-for="gate in completedGates.slice(0, 6)"
            :key="gate.id"
            :gate="gate"
            :claimed="gate.claimedAt !== null"
            @claim="claimRewards(gate)"
          />
        </div>
      </div>
    </div>

    <!-- Gate Detail Modal -->
    <Transition name="modal-fade">
      <div v-if="showGateDetail" class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div class="absolute inset-0 bg-black/70 backdrop-blur-sm" aria-hidden="true" @click="closeGateDetail" />
        <div
          ref="dialogRef"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gate-detail-title"
          tabindex="-1"
          class="relative w-full max-w-2xl max-h-[90vh] overflow-hidden bg-hunter-card border border-hunter-border rounded-2xl shadow-2xl animate-modal-in"
        >
          <div class="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-hunter-border">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-12 h-12 flex-shrink-0 rounded-xl flex items-center justify-center text-3xl" aria-hidden="true" :style="{ background: `linear-gradient(135deg, ${showGateDetail.color}30, ${showGateDetail.color}10)`, color: showGateDetail.color }">
                {{ showGateDetail.icon }}
              </div>
              <div class="min-w-0">
                <h3 id="gate-detail-title" class="font-cinzel text-hunter-text text-xl truncate">{{ showGateDetail.name }}</h3>
                <p class="text-hunter-textMuted text-sm">{{ showGateDetail.type === 'boss' ? 'BOSS GATE' : showGateDetail.type.charAt(0).toUpperCase() + showGateDetail.type.slice(1) }} • {{ showGateDetail.difficulty }}</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" @click="closeGateDetail" class="text-hunter-textMuted hover:text-hunter-text flex-shrink-0" aria-label="Close gate details">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </Button>
          </div>

          <div class="p-4 sm:p-6 space-y-6 max-h-[70vh] overflow-y-auto">
            <div class="text-hunter-textMuted leading-relaxed">{{ showGateDetail.description }}</div>

            <!-- Requirements -->
            <div class="bg-hunter-bg border border-hunter-border/50 rounded-xl p-4">
              <h4 class="font-cinzel text-hunter-gold text-sm mb-3 uppercase tracking-wider">Requirements</h4>
              <div class="space-y-2 text-sm">
                <div v-if="showGateDetail.requirements.minLevel" class="flex items-center gap-2">
                  <span class="w-5 h-5 rounded-full bg-hunter-primary/20 flex items-center justify-center text-hunter-primary text-xs" aria-hidden="true">◆</span>
                  <span>Level {{ showGateDetail.requirements.minLevel }}+</span>
                </div>
                <div v-if="showGateDetail.requirements.minRank" class="flex items-center gap-2">
                  <span class="w-5 h-5 rounded-full bg-hunter-gold/20 flex items-center justify-center text-hunter-gold text-xs" aria-hidden="true">★</span>
                  <span>{{ showGateDetail.requirements.minRank }}-Rank or higher</span>
                </div>
                <div v-if="showGateDetail.requirements.requiredStats" class="flex items-center gap-2">
                  <span class="w-5 h-5 rounded-full bg-hunter-primary/20 flex items-center justify-center text-hunter-primary text-xs" aria-hidden="true">📊</span>
                  <span v-for="(val, stat) in showGateDetail.requirements.requiredStats" :key="stat" class="px-2 py-0.5 text-xs font-mono rounded bg-hunter-bg border border-hunter-border/50">
                    {{ stat }}: {{ val }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Objectives -->
            <div>
              <h4 class="font-cinzel text-hunter-gold text-sm mb-3 uppercase tracking-wider">Objectives</h4>
              <div class="space-y-3">
                <ObjectiveRow
                  v-for="objective in showGateDetail.objectives"
                  :key="objective.id"
                  :objective="objective"
                />
              </div>
            </div>

            <!-- Rewards -->
            <div class="bg-hunter-bg border border-hunter-border/50 rounded-xl p-4">
              <h4 class="font-cinzel text-hunter-gold text-sm mb-3 uppercase tracking-wider">Rewards</h4>
              <div class="flex flex-wrap gap-2">
                <div
                  v-for="(reward, index) in showGateDetail.rewards"
                  :key="`${reward.type}-${index}`"
                  class="px-3 py-2 bg-hunter-bg border border-hunter-border/50 rounded-lg flex items-center gap-2"
                >
                  <span class="text-lg" aria-hidden="true">{{ getRewardIcon(reward.type) }}</span>
                  <span class="font-mono text-sm">{{ reward.description }}</span>
                </div>
              </div>
            </div>

            <!-- Time Remaining -->
            <div class="flex items-center justify-between p-4 bg-hunter-bg border border-hunter-border rounded-xl">
              <div class="flex items-center gap-2">
                <span class="text-2xl" aria-hidden="true">⏳</span>
                <div>
                  <p class="font-cinzel text-hunter-gold text-sm">Time Remaining</p>
                  <p class="font-mono text-hunter-text">{{ formatTimeRemaining(showGateDetail.expiresAt - currentTime()) }}</p>
                </div>
              </div>
            </div>

            <!-- Actions -->
            <div class="flex gap-3 pt-4 border-t border-hunter-border">
              <Button
                v-if="!showGateDetail.completedAt"
                :variant="canEnter ? 'gold' : 'secondary'"
                :disabled="!canEnter"
                class="flex-1"
                @click="enterGate(showGateDetail)"
              >
                <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 3.055A9.001 9.001 0 1020.945 12H12a9.001 9.001 0 00-9-8.945M12 12a9 9 0 000 18 9 9 0 000-18z" />
                </svg>
                Enter Gate
              </Button>
              <Button
                v-if="showGateDetail.completedAt && !showGateDetail.claimedAt"
                variant="gold"
                class="flex-1"
                @click="claimRewards(showGateDetail)"
              >
                <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                </svg>
                Claim Rewards
              </Button>
              <Button
                v-else-if="showGateDetail.claimedAt"
                variant="secondary"
                class="flex-1"
                disabled
              >
                <svg class="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                  <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                </svg>
                Claimed
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>