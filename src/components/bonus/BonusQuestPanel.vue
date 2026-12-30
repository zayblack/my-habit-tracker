<script setup lang="ts">
import { computed } from 'vue';
import { useBonusQuestsStore } from '../../stores/bonusQuests';
import type { BonusQuestTemplate } from '../../data/bonusQuests';
import { DIFFICULTY_XP, STAT_COLORS, STAT_ICONS, STAT_LABELS } from '../../types';
import { FREQUENCY_SHORT_LABELS } from '../../utils/schedule';
import { getChainStagePreview } from '../../utils/chain';
import Card from '../ui/Card.vue';
import Button from '../ui/Button.vue';
import DifficultyBadge from '../ui/DifficultyBadge.vue';
import FocusCategoryToggles from './FocusCategoryToggles.vue';

const emit = defineEmits<{
  accept: [template: BonusQuestTemplate];
}>();

const bonusQuestsStore = useBonusQuestsStore();
const offers = computed(() => bonusQuestsStore.eligibleOffers);
const hasFocus = computed(() => bonusQuestsStore.focusStats.length > 0);
const focusedLabels = computed(() =>
  bonusQuestsStore.focusStats.map((stat) => STAT_LABELS[stat]).join(', '),
);

function unlockLabel(reasons: string[], template: BonusQuestTemplate): string {
  if (reasons.length === 0) return `Focus on ${STAT_LABELS[template.stat]}`;
  return reasons.join(' • ');
}
</script>

<template>
  <section aria-labelledby="bonus-quests-title" data-testid="bonus-quest-panel">
    <Card variant="gold" padding="md" class="space-y-4">
      <div class="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 id="bonus-quests-title" class="font-cinzel text-hunter-gold text-xl">Bonus Quests</h2>
          <p class="text-hunter-textMuted font-mono text-xs mt-1">
            Choose what you want to improve to unlock optional quest offers.
          </p>
        </div>
        <span
          v-if="offers.length > 0"
          class="px-2.5 py-1 min-h-[28px] inline-flex items-center text-xs font-mono rounded-full border border-hunter-gold/40 bg-hunter-gold/10 text-hunter-gold"
        >
          {{ offers.length }} available
        </span>
      </div>

      <FocusCategoryToggles />

      <div v-if="!hasFocus" class="text-center py-4" data-testid="bonus-empty-focus">
        <p class="text-hunter-text text-sm">Pick at least one focus category to see bonus quests.</p>
        <p class="text-hunter-textMuted font-mono text-xs mt-1">
          You can change your focus at any time.
        </p>
      </div>

      <div v-else-if="offers.length === 0" class="text-center py-4" data-testid="bonus-empty">
        <p class="text-hunter-text text-sm">No bonus quests unlocked yet.</p>
        <p class="text-hunter-textMuted font-mono text-xs mt-1">
          Keep completing {{ focusedLabels }} quests and leveling up to unlock more offers.
        </p>
      </div>

      <div v-else class="space-y-3">
        <article
          v-for="offer in offers"
          :key="offer.template.id"
          :data-testid="`bonus-offer-${offer.template.id}`"
          class="bg-hunter-bg border border-hunter-border/60 rounded-xl p-4 space-y-3"
        >
          <div class="flex items-start gap-3">
            <div
              class="w-11 h-11 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
              aria-hidden="true"
              :style="{ background: `linear-gradient(135deg, ${STAT_COLORS[offer.template.stat]}30, transparent)`, color: STAT_COLORS[offer.template.stat] }"
            >
              {{ STAT_ICONS[offer.template.stat] }}
            </div>
            <div class="flex-1 min-w-0">
              <h3 class="font-cinzel text-hunter-text text-lg">{{ offer.template.name }}</h3>
              <p class="text-sm text-hunter-textMuted mt-0.5">{{ offer.template.description }}</p>
            </div>
          </div>

          <div class="flex items-center gap-2 flex-wrap">
            <span
              class="px-2 py-0.5 text-xs font-mono rounded-full border"
              :style="{
                borderColor: `${STAT_COLORS[offer.template.stat]}60`,
                backgroundColor: `${STAT_COLORS[offer.template.stat]}15`,
                color: STAT_COLORS[offer.template.stat],
              }"
            >
              {{ STAT_LABELS[offer.template.stat] }}
            </span>
            <DifficultyBadge
              :difficulty="offer.template.difficulty"
              size="sm"
              :showXp="true"
              :xp="DIFFICULTY_XP[offer.template.difficulty]"
            />
            <span class="px-2 py-0.5 text-xs font-mono rounded-full bg-hunter-border/40 text-hunter-textMuted">
              {{ FREQUENCY_SHORT_LABELS[offer.template.frequency] }}
            </span>
            <span
              v-if="offer.template.suggestedChainLength"
              class="px-2 py-0.5 text-xs font-mono rounded-full border border-hunter-gold/40 bg-hunter-gold/10 text-hunter-gold"
              :title="getChainStagePreview(offer.template.suggestedChainLength)"
            >
              {{ offer.template.suggestedChainLength }}-STAGE CHAIN
            </span>
          </div>

          <p class="text-xs font-mono text-hunter-textMuted">
            <span class="text-hunter-gold">Unlocked by:</span>
            {{ unlockLabel(offer.reasons, offer.template) }}
          </p>

          <div class="flex flex-col sm:flex-row gap-2">
            <Button
              variant="gold"
              size="md"
              class="flex-1"
              :aria-label="`Accept ${offer.template.name}`"
              @click="emit('accept', offer.template)"
            >
              Accept
            </Button>
            <Button
              variant="secondary"
              size="md"
              class="flex-1"
              :aria-label="`Dismiss ${offer.template.name}`"
              @click="bonusQuestsStore.dismissOffer(offer.template.id)"
            >
              Dismiss
            </Button>
          </div>
        </article>
      </div>
    </Card>
  </section>
</template>
