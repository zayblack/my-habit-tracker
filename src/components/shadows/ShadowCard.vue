<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  SHADOW_MAX_LEVEL,
  SHADOW_STRENGTHEN_COST,
  useShadowsStore,
} from '../../stores/shadows';
import { useHunterStore } from '../../stores/hunter';
import RankBadge from '../ui/RankBadge.vue';
import Card from '../ui/Card.vue';
import Button from '../ui/Button.vue';
import { useDialog } from '../../composables/useDialog';
import type { Shadow, StatType } from '../../types';
import { STAT_COLORS, STAT_ICONS, STAT_LABELS } from '../../types';
import { formatDate } from '../../utils/dates';

interface Props {
  shadow: Shadow;
}

const props = defineProps<Props>();
const shadowsStore = useShadowsStore();
const hunterStore = useHunterStore();

const bonusPercent = computed(() => shadowsStore.getShadowBonusPercent(props.shadow));
const isMaxLevel = computed(() => props.shadow.level >= SHADOW_MAX_LEVEL);
const canStrengthen = computed(
  () => !isMaxLevel.value && hunterStore.state.statPoints >= SHADOW_STRENGTHEN_COST,
);
const strengthenLabel = computed(() => {
  if (isMaxLevel.value) return `Max LV. ${SHADOW_MAX_LEVEL}`;
  return `Strengthen (${SHADOW_STRENGTHEN_COST} SP)`;
});
const strengthenTitle = computed(() => {
  if (isMaxLevel.value) return 'This shadow has reached the maximum level';
  if (!canStrengthen.value) return `Requires ${SHADOW_STRENGTHEN_COST} unallocated stat point(s)`;
  return `Spend ${SHADOW_STRENGTHEN_COST} stat point to increase level`;
});

const statColor = computed(() => STAT_COLORS[props.shadow.stat as StatType]);
const statIcon = computed(() => STAT_ICONS[props.shadow.stat as StatType]);
const statLabel = computed(() => STAT_LABELS[props.shadow.stat as StatType]);

const showDismissConfirm = ref(false);
const dismissDialogRef = ref<HTMLElement | null>(null);

function requestDismiss() {
  showDismissConfirm.value = true;
}

function cancelDismiss() {
  showDismissConfirm.value = false;
}

function confirmDismiss() {
  shadowsStore.dismissShadow(props.shadow.id);
  showDismissConfirm.value = false;
}

function handleUpgrade() {
  if (!canStrengthen.value) return;
  shadowsStore.upgradeShadow(props.shadow.id);
}

useDialog({
  open: () => showDismissConfirm.value,
  dialogRef: dismissDialogRef,
  onClose: cancelDismiss,
});
</script>

<template>
  <Card variant="glow" padding="md" class="relative group">
    <div class="relative flex flex-col gap-4">
      <!-- Header -->
      <div class="flex items-start justify-between gap-4">
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 mb-1.5 flex-wrap">
            <RankBadge :rank="shadow.rank" size="sm" />
            <span class="text-xs font-mono text-hunter-textMuted uppercase tracking-wider">
              LV. {{ shadow.level }}
            </span>
          </div>
          
          <h3 class="font-cinzel text-hunter-text text-lg truncate">{{ shadow.habitName }}</h3>
          
          <p class="text-sm text-hunter-textMuted mt-1">
            Extracted {{ formatDate(shadow.extractedAt) }} • {{ shadow.totalCompletions }} completions
          </p>
        </div>
        
        <!-- Stat icon -->
        <div 
          class="flex-shrink-0 w-14 h-14 rounded-xl flex items-center justify-center text-3xl"
          aria-hidden="true"
          :style="{ background: `linear-gradient(135deg, ${statColor}30, ${statColor}10)`, color: statColor }"
        >
          {{ statIcon }}
        </div>
      </div>
      
      <!-- Stat & Progress -->
      <div class="flex items-center justify-between gap-4 flex-wrap pt-2 border-t border-hunter-border/30">
        <div class="flex items-center gap-3 flex-wrap">
          <span :style="{ color: statColor }" class="font-mono">{{ statLabel }}</span>
          <span class="text-hunter-textMuted font-mono text-xs">{{ shadow.totalCompletions }} completions</span>
          <span class="text-hunter-gold font-mono text-xs" :title="`Bonus XP for ${statLabel} quests`">
            +{{ bonusPercent }}% {{ shadow.stat }} XP
          </span>
        </div>
        
        <div class="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            @click="handleUpgrade"
            :disabled="!canStrengthen"
            :title="strengthenTitle"
            class="inline-flex items-center gap-1 px-4 py-2.5 min-h-[44px] text-xs font-mono rounded-lg border transition-all"
            :class="canStrengthen
              ? 'border-hunter-gold/50 text-hunter-gold hover:bg-hunter-gold/10'
              : 'border-hunter-border/50 text-hunter-textMuted cursor-not-allowed'"
            :aria-label="`Strengthen ${shadow.habitName}: ${strengthenTitle}`"
          >
            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
            </svg>
            {{ strengthenLabel }}
          </button>
          
          <button
            type="button"
            @click="requestDismiss"
            class="inline-flex items-center gap-1 px-4 py-2.5 min-h-[44px] text-xs font-mono rounded-lg border border-hunter-red/50 text-hunter-red hover:bg-hunter-red/10 transition-all"
            :aria-label="`Release ${shadow.habitName}`"
          >
            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
            Release
          </button>
        </div>
      </div>
      
      <!-- Level Progress -->
      <div
        class="h-1.5 bg-hunter-bg border border-hunter-border rounded-full overflow-hidden"
        role="progressbar"
        :aria-label="`${shadow.habitName} shadow level progress`"
        aria-valuemin="1"
        aria-valuemax="10"
        :aria-valuenow="Math.min(shadow.level, 10)"
      >
        <div
          class="h-full rounded-full bg-gradient-to-r transition-all duration-1000"
          :style="{
            width: `${Math.min(shadow.level / 10, 1) * 100}%`,
            background: `linear-gradient(90deg, ${statColor}, ${statColor}dd)`,
          }"
        />
      </div>
    </div>

    <Teleport to="body">
      <Transition name="modal-fade">
        <div v-if="showDismissConfirm" class="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div class="absolute inset-0 bg-black/70 backdrop-blur-sm" aria-hidden="true" @click="cancelDismiss" />
          <div
            ref="dismissDialogRef"
            role="alertdialog"
            aria-modal="true"
            :aria-labelledby="`dismiss-shadow-title-${shadow.id}`"
            :aria-describedby="`dismiss-shadow-desc-${shadow.id}`"
            tabindex="-1"
            class="relative w-full max-w-md bg-hunter-card border border-hunter-red/50 rounded-2xl p-6 shadow-glow-red animate-modal-in"
          >
            <h2 :id="`dismiss-shadow-title-${shadow.id}`" class="font-cinzel text-hunter-red text-xl mb-2">Release Shadow</h2>
            <p :id="`dismiss-shadow-desc-${shadow.id}`" class="text-hunter-textMuted mb-6">
              Release <span class="font-mono text-hunter-text">{{ shadow.habitName }}</span> from your Shadow Army? Its bonus and level will be lost.
            </p>
            <div class="flex gap-3">
              <Button variant="secondary" class="flex-1" @click="cancelDismiss" data-autofocus>Cancel</Button>
              <Button variant="danger" class="flex-1" @click="confirmDismiss">Release</Button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </Card>
</template>