<script setup lang="ts">
import { computed } from 'vue';
import { useSkillsStore } from '../../stores/skills';
import type { Skill, SkillEffect } from '../../types/skills';
import { SKILL_TREE, getBranchColor, TIER_LEVEL_REQUIREMENTS } from '../../types/skills';
import Button from '../ui/Button.vue';

const skillsStore = useSkillsStore();

const props = defineProps<{
  skill: Skill;
  canUnlock: boolean;
  isUnlocked: boolean;
  availablePoints: number;
}>();

const emit = defineEmits<{
  unlock: [];
  close: [];
}>();

const branchColor = computed(() => getBranchColor(props.skill.branch));

const prerequisites = computed(() => {
  return props.skill.prerequisites.map((id: string) => {
    const skill = SKILL_TREE.find(s => s.id === id);
    return skill;
  }).filter(Boolean) as Skill[];
});

const unmetPrereqs = computed(() => {
  return prerequisites.value.filter((p: Skill) => !skillsStore.isUnlocked(p.id));
});

const effects = computed(() => {
  return props.skill.effects.map(e => describeEffect(e));
});

function describeEffect(e: SkillEffect): string {
  switch (e.type) {
    case 'xp_multiplier':
      return `+${Math.round(e.value * 100)}% XP ${e.condition ? `(${e.condition})` : ''}`;
    case 'stat_bonus':
      return `+${e.value} ${e.condition ?? ''}`.trim();
    case 'streak_freeze':
      if (e.condition === 'weekly') return `+${e.value} streak freeze/week`;
      if (e.condition === 'recharge_rate') return `Streak freezes recharge ${e.value}x faster`;
      if (e.condition === 'preserve') return `${Math.round(e.value * 100)}% chance to preserve streak freeze`;
      return `${e.value} streak freeze`;
    case 'xp_bonus':
      return `+${Math.round(e.value * 100)}% XP ${e.condition ? `(${e.condition})` : ''}`;
    case 'custom':
      return formatCustomEffect(e);
    case 'shadow_bonus':
      return `+${Math.round(e.value * 100)}% Shadow XP`;
    case 'gate_key_chance':
      return `${Math.round(e.value * 100)}% chance for gate key on ${e.condition ?? 'quest completion'}`;
    default:
      return e.type;
  }
}

function formatCustomEffect(effect: SkillEffect): string {
  const descriptions: Record<string, string> = {
    'difficulty_reduction': 'Hard/S-Rank quests count as lower difficulty',
    'auto_complete': `${Math.round(effect.value * 100)}% chance to auto-complete easy quest`,
    'immortal_streak': 'Streak can never be broken',
    'early_completion': 'Complete within 1 hour for bonus XP',
    'early_weekly': 'Weekly quests can be done 1 day early',
    'preserve': `${Math.round(effect.value * 100)}% chance to preserve streak freeze`,
    'early_window': 'Early completion window extended to 3 hours',
    'instant_complete': 'Once/week: instantly complete any daily quest',
    'weekly_as_daily': 'Weekly quests count as daily',
    'mastery_bonus': '+5% XP per quest after 7-day streak',
    'weekly_freeze': 'Streak freezes apply to weekly quests',
    'chain_bonus': '3 mental quests → next quest double XP',
    'extra_slots': '+2 additional active quest slots',
    'streak_pause': 'Missed days pause streak instead of breaking',
    'full_preview': 'See all future quest rewards',
    'scaling_xp': 'XP scales with total completions (1% per 100)',
    'downgrade_chance': `${Math.round(effect.value * 100)}% chance to downgrade quest difficulty`,
    'gate_warning': '1 hour warning before gate spawn',
    'shadow_insight': 'See hidden shadow stats',
    'gate_transparency': 'See true gate difficulty/rewards',
    'early_extraction': 'Extract shadows at 3-day streak',
    'gate_rewards': 'Gate rewards doubled',
  };
  return descriptions[effect.condition ?? ''] || `Custom: ${effect.condition ?? 'unknown effect'}`;
}

function handleUnlock() {
  emit('unlock');
}

function handleClose() {
  emit('close');
}
</script>

<template>
  <div class="animate-in">
    <!-- Header -->
    <div class="flex items-start justify-between gap-4 mb-6">
      <div class="flex items-center gap-4 min-w-0">
        <div
          class="w-16 h-16 flex-shrink-0 rounded-xl flex items-center justify-center text-4xl"
          aria-hidden="true"
          :style="{ background: `linear-gradient(135deg, ${branchColor}30, ${branchColor}10)`, color: branchColor }"
        >
          {{ skill.icon }}
        </div>
        <div class="min-w-0">
          <h3 id="skill-detail-title" class="font-cinzel text-hunter-text text-2xl">{{ skill.name }}</h3>
          <div class="flex items-center gap-2 mt-1">
            <span class="px-2 py-0.5 text-xs font-mono rounded bg-hunter-bg border border-hunter-border/50 text-hunter-textMuted">
              Tier {{ skill.tier }}
            </span>
            <span class="px-2 py-0.5 text-xs font-mono rounded" :style="{ background: `${branchColor}30`, color: branchColor, borderColor: branchColor }">
              {{ skill.branch }}
            </span>
          </div>
        </div>
      </div>

      <Button variant="ghost" size="sm" @click="handleClose" class="text-hunter-textMuted hover:text-hunter-text flex-shrink-0" aria-label="Close skill details">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </Button>
    </div>

    <!-- Description -->
    <div class="mb-6 p-4 bg-hunter-bg border border-hunter-border/50 rounded-xl">
      <p class="text-hunter-textMuted leading-relaxed">{{ skill.description }}</p>
    </div>

    <!-- Effects -->
    <div class="mb-6">
      <h4 class="font-cinzel text-hunter-gold text-sm mb-3 uppercase tracking-wider">Effects</h4>
      <div class="space-y-2">
        <div v-for="(effect, index) in effects" :key="index" class="flex items-center gap-2 p-3 bg-hunter-bg border border-hunter-border/50 rounded-lg">
          <div class="w-2 h-2 rounded-full flex-shrink-0" aria-hidden="true" :style="{ background: branchColor }" />
          <span class="text-hunter-text text-sm">{{ effect }}</span>
        </div>
      </div>
    </div>

    <!-- Prerequisites -->
    <div v-if="prerequisites.length > 0" class="mb-6">
      <h4 class="font-cinzel text-hunter-gold text-sm mb-3 uppercase tracking-wider">Prerequisites</h4>
      <div class="flex flex-wrap gap-2">
        <div
          v-for="prereq in prerequisites"
          :key="prereq.id"
          class="flex items-center gap-2 px-3 py-2 bg-hunter-bg border rounded-lg"
          :class="skillsStore.isUnlocked(prereq.id)
            ? 'border-hunter-primary/50'
            : 'border-hunter-border/50 opacity-50'"
        >
          <div class="w-8 h-8 rounded-lg flex items-center justify-center text-lg" aria-hidden="true" :style="{ background: `linear-gradient(135deg, ${getBranchColor(prereq.branch)}30, ${getBranchColor(prereq.branch)}10)`, color: getBranchColor(prereq.branch) }">
            {{ prereq.icon }}
          </div>
          <div class="flex flex-col">
            <span class="font-cinzel text-xs" :class="skillsStore.isUnlocked(prereq.id) ? 'text-hunter-text' : 'text-hunter-textMuted'">
              {{ prereq.name }}
            </span>
            <span class="text-[10px] font-mono" :class="skillsStore.isUnlocked(prereq.id) ? 'text-hunter-primary' : 'text-hunter-textMuted'">
              {{ skillsStore.isUnlocked(prereq.id) ? 'Unlocked' : 'Locked' }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- Cost & Unlock Button -->
    <div class="flex items-center justify-between gap-3 flex-wrap pt-4 border-t border-hunter-border/30">
      <div class="flex items-center gap-3">
        <div class="flex items-center gap-1.5 text-hunter-gold">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span class="font-cinzel text-lg">{{ skill.cost }}</span>
        </div>
        <span class="text-hunter-textMuted font-mono text-sm">Skill Points</span>
      </div>

      <Button
        v-if="!isUnlocked && canUnlock"
        variant="gold"
        @click="handleUnlock"
        :disabled="availablePoints < skill.cost"
        class="flex-1"
      >
        Unlock ({{ skill.cost }} SP)
      </Button>

      <div v-else-if="isUnlocked" class="flex items-center gap-2 text-hunter-primary">
        <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
        </svg>
        <span class="font-mono">Unlocked</span>
      </div>

      <div v-else-if="!canUnlock" class="text-hunter-textMuted font-mono text-sm">
        {{ unmetPrereqs.length > 0
          ? `Requires: ${unmetPrereqs.map(p => p.name).join(', ')}`
          : `Requires Level ${TIER_LEVEL_REQUIREMENTS[skill.tier]}` }}
      </div>

      <div v-else class="text-hunter-textMuted font-mono text-sm">
        Need {{ skill.cost - availablePoints }} more SP
      </div>
    </div>
  </div>
</template>
