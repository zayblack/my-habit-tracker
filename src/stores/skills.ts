import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { Skill, SkillBranch, SkillTreeState, SkillTier } from '../types/skills';
import { SKILL_TREE, getSkillById, TIER_LEVEL_REQUIREMENTS } from '../types/skills';
import { useHunterStore } from './hunter';

export const useSkillsStore = defineStore('skills', () => {
  const hunterStore = useHunterStore();

  // State
  const unlockedSkills = ref<string[]>([]);
  const allocatedPoints = ref(0);

  // Load from persistence
  function load(state?: SkillTreeState) {
    if (state) {
      unlockedSkills.value = state.unlockedSkills || [];
      allocatedPoints.value = state.allocatedPoints || 0;
    }
  }

  function getPersistedState(): SkillTreeState {
    return {
      unlockedSkills: [...unlockedSkills.value],
      allocatedPoints: allocatedPoints.value,
      availablePoints: hunterStore.state.statPoints,
    };
  }

  // Computed
  const availablePoints = computed(() => hunterStore.state.statPoints);

  const isUnlocked = computed(() => (skillId: string) => unlockedSkills.value.includes(skillId));

  const canUnlockSkill = computed(() => (skillId: string) => {
    const skill = getSkillById(skillId);
    if (!skill) return false;
    if (isUnlocked.value(skillId)) return false;
    if (availablePoints.value < skill.cost) return false;
    if (hunterStore.state.level < TIER_LEVEL_REQUIREMENTS[skill.tier]) return false;
    return skill.prerequisites.every(prereq => isUnlocked.value(prereq));
  });

  const skillsByBranch = computed(() => {
    const branches: Record<SkillBranch, Skill[]> = {
      STR: [], AGI: [], INT: [], VIT: [], SENSE: [],
    };
    for (const skill of SKILL_TREE) {
      branches[skill.branch].push(skill);
    }
    return branches;
  });

  const skillsByTier = computed(() => {
    const tiers: Record<SkillTier, Skill[]> = {
      1: [], 2: [], 3: [], 4: [],
    };
    for (const skill of SKILL_TREE) {
      tiers[skill.tier].push(skill);
    }
    return tiers;
  });

  const totalUnlocked = computed(() => unlockedSkills.value.length);

  const branchProgress = computed(() => {
    const progress: Record<SkillBranch, { unlocked: number; total: number }> = {
      STR: { unlocked: 0, total: 0 },
      AGI: { unlocked: 0, total: 0 },
      INT: { unlocked: 0, total: 0 },
      VIT: { unlocked: 0, total: 0 },
      SENSE: { unlocked: 0, total: 0 },
    };
    for (const skill of SKILL_TREE) {
      progress[skill.branch].total++;
      if (unlockedSkills.value.includes(skill.id)) {
        progress[skill.branch].unlocked++;
      }
    }
    return progress;
  });

  // Actions
  function unlockSkill(skillId: string): boolean {
    const skill = getSkillById(skillId);
    if (!skill) return false;
    if (!canUnlockSkill.value(skillId)) return false;

    // Deduct points from hunter
    if (hunterStore.state.statPoints < skill.cost) return false;

    hunterStore.state.statPoints -= skill.cost;
    allocatedPoints.value += skill.cost;
    unlockedSkills.value.push(skillId);

    return true;
  }

  function resetSkills() {
    unlockedSkills.value = [];
    allocatedPoints.value = 0;
    // Note: This doesn't refund stat points to hunter - would need separate handling
  }

  function getSkillEffects(skillId: string) {
    const skill = getSkillById(skillId);
    return skill?.effects || [];
  }

  function hasSkill(skillId: string): boolean {
    return unlockedSkills.value.includes(skillId);
  }

  function getActiveEffects() {
    const effects: any[] = [];
    for (const skillId of unlockedSkills.value) {
      const skill = getSkillById(skillId);
      if (skill) {
        effects.push(...skill.effects.map(e => ({ ...e, source: skill.name, skillId })));
      }
    }
    return effects;
  }

  return {
    unlockedSkills,
    allocatedPoints,
    load,
    getPersistedState,
    availablePoints,
    isUnlocked,
    canUnlockSkill,
    skillsByBranch,
    skillsByTier,
    totalUnlocked,
    branchProgress,
    unlockSkill,
    resetSkills,
    getSkillEffects,
    hasSkill,
    getActiveEffects,
  };
});