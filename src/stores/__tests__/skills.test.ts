import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useSkillsStore } from '../skills';
import { useHunterStore } from '../hunter';
import { SKILL_TREE, TIER_LEVEL_REQUIREMENTS, getSkillById } from '../../types/skills';

function setup() {
  setActivePinia(createPinia());
  const hunter = useHunterStore();
  const skills = useSkillsStore();
  return { hunter, skills };
}

/** Puts the hunter at the given level (total XP at the start of that level). */
function setLevel(hunter: ReturnType<typeof useHunterStore>, level: number): void {
  // Reaching level L requires total XP >= 100 * L^1.5; add a small buffer to stay safely inside the level.
  hunter.resetHunter();
  const totalXp = Math.ceil(100 * Math.pow(level, 1.5)) + 1;
  hunter.addXp(totalXp);
  if (hunter.state.level !== level) {
    throw new Error(`Expected level ${level}, got ${hunter.state.level}`);
  }
}

describe('useSkillsStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('starts with no unlocked skills and derives available points from the hunter', () => {
    const { hunter, skills } = setup();
    expect(skills.unlockedSkills).toEqual([]);
    expect(skills.allocatedPoints).toBe(0);
    expect(skills.availablePoints).toBe(0);
    expect(skills.totalUnlocked).toBe(0);

    hunter.state.statPoints = 3;
    expect(skills.availablePoints).toBe(3);
  });

  describe('canUnlockSkill', () => {
    // iron_will: STR tier 1, cost 1, no prerequisites
    it('rejects unknown skills', () => {
      const { skills } = setup();
      expect(skills.canUnlockSkill('does_not_exist')).toBe(false);
    });

    it('requires enough stat points', () => {
      const { hunter, skills } = setup();
      setLevel(hunter, 5);
      hunter.state.statPoints = 0;
      expect(skills.canUnlockSkill('iron_will')).toBe(false);

      hunter.state.statPoints = 1;
      expect(skills.canUnlockSkill('iron_will')).toBe(true);
    });

    it('requires the tier level requirement', () => {
      const { hunter, skills } = setup();
      const tier1Skill = SKILL_TREE.find((s) => s.tier === 1)!;
      setLevel(hunter, TIER_LEVEL_REQUIREMENTS[1] - 1);
      hunter.state.statPoints = 10;
      expect(skills.canUnlockSkill(tier1Skill.id)).toBe(false);

      setLevel(hunter, TIER_LEVEL_REQUIREMENTS[1]);
      hunter.state.statPoints = 10;
      expect(skills.canUnlockSkill(tier1Skill.id)).toBe(true);
    });

    it('requires prerequisites to be unlocked first', () => {
      // titan_grip (tier 2) requires crushing_blow (tier 1, no prerequisites)
      const { hunter, skills } = setup();
      setLevel(hunter, 15); // tier 2 level requirement
      hunter.state.statPoints = 10;

      expect(skills.canUnlockSkill('titan_grip')).toBe(false);
      expect(skills.canUnlockSkill('crushing_blow')).toBe(true);
      expect(skills.unlockSkill('crushing_blow')).toBe(true);
      expect(skills.canUnlockSkill('titan_grip')).toBe(true);
      expect(skills.unlockSkill('titan_grip')).toBe(true);
      expect(hunter.state.statPoints).toBe(10 - 1 - 2);
      // An unrelated branch's tier 2 skill still needs its own prerequisite
      expect(skills.canUnlockSkill('berserker')).toBe(false);
    });

    it('rejects skills that are already unlocked', () => {
      const { hunter, skills } = setup();
      setLevel(hunter, 5);
      hunter.state.statPoints = 5;
      expect(skills.unlockSkill('iron_will')).toBe(true);
      expect(skills.canUnlockSkill('iron_will')).toBe(false);
      expect(skills.unlockSkill('iron_will')).toBe(false);
      expect(skills.unlockedSkills).toEqual(['iron_will']);
      expect(hunter.state.statPoints).toBe(4);
    });

    it('rejects when stat points are below the skill cost', () => {
      // juggernaut (tier 2, cost 2) requires crushing_blow; test a cheap tier-1 skill with 0 points instead
      const { hunter, skills } = setup();
      setLevel(hunter, 5);
      hunter.state.statPoints = 0;
      expect(skills.unlockSkill('iron_will')).toBe(false);
      expect(skills.unlockedSkills).toEqual([]);
    });
  });

  describe('unlockSkill', () => {
    it('deducts points from the hunter and tracks allocation', () => {
      const { hunter, skills } = setup();
      setLevel(hunter, 5);
      const startPoints = hunter.state.statPoints;
      const skill = getSkillById('iron_will')!;
      expect(startPoints).toBeGreaterThanOrEqual(skill.cost);

      expect(skills.unlockSkill('iron_will')).toBe(true);
      expect(skills.unlockedSkills).toEqual(['iron_will']);
      expect(skills.allocatedPoints).toBe(skill.cost);
      expect(hunter.state.statPoints).toBe(startPoints - skill.cost);
      expect(skills.availablePoints).toBe(hunter.state.statPoints);
      expect(skills.hasSkill('iron_will')).toBe(true);
      expect(skills.isUnlocked('iron_will')).toBe(true);
      expect(skills.isUnlocked('body_hardening')).toBe(false);
    });

    it('deducts the full cost for multi-point skills', () => {
      const expensive = SKILL_TREE.find((s) => s.cost > 1)!;
      const { hunter, skills } = setup();
      setLevel(hunter, TIER_LEVEL_REQUIREMENTS[expensive.tier]);
      hunter.state.statPoints = expensive.cost + 2;

      // Grant every transitive prerequisite directly so only this skill's cost is under test.
      const grantPrereqs = (skillId: string): void => {
        const skill = getSkillById(skillId);
        if (!skill) return;
        for (const prereq of skill.prerequisites) {
          if (!skills.unlockedSkills.includes(prereq)) {
            skills.unlockedSkills.push(prereq);
            grantPrereqs(prereq);
          }
        }
      };
      grantPrereqs(expensive.id);

      const before = hunter.state.statPoints;
      expect(skills.unlockSkill(expensive.id)).toBe(true);
      expect(hunter.state.statPoints).toBe(before - expensive.cost);
      expect(skills.allocatedPoints).toBe(expensive.cost);
    });

    it('returns false for an unknown skill', () => {
      const { skills } = setup();
      expect(skills.unlockSkill('nope')).toBe(false);
    });
  });

  describe('resetSkills', () => {
    it('clears unlocks and allocation without refunding the hunter (current behaviour)', () => {
      const { hunter, skills } = setup();
      setLevel(hunter, 5);
      const startPoints = hunter.state.statPoints;
      skills.unlockSkill('iron_will');

      skills.resetSkills();
      expect(skills.unlockedSkills).toEqual([]);
      expect(skills.allocatedPoints).toBe(0);
      expect(hunter.state.statPoints).toBe(startPoints - 1);
    });
  });

  describe('projections', () => {
    it('groups skills by branch and tier without losing any', () => {
      const { skills } = setup();
      const byBranch = skills.skillsByBranch;
      const byTier = skills.skillsByTier;

      const branchTotal = Object.values(byBranch).reduce((sum, list) => sum + list.length, 0);
      const tierTotal = Object.values(byTier).reduce((sum, list) => sum + list.length, 0);
      expect(branchTotal).toBe(SKILL_TREE.length);
      expect(tierTotal).toBe(SKILL_TREE.length);

      for (const skill of SKILL_TREE) {
        expect(byBranch[skill.branch]).toContainEqual(skill);
        expect(byTier[skill.tier]).toContainEqual(skill);
      }
    });

    it('reports branch progress using tree totals', () => {
      const { hunter, skills } = setup();
      setLevel(hunter, 5);
      hunter.state.statPoints = 5;

      const expectedStrTotal = SKILL_TREE.filter((s) => s.branch === 'STR').length;
      expect(skills.branchProgress.STR).toEqual({ unlocked: 0, total: expectedStrTotal });

      skills.unlockSkill('iron_will');
      expect(skills.branchProgress.STR).toEqual({ unlocked: 1, total: expectedStrTotal });
      expect(skills.branchProgress.AGI.unlocked).toBe(0);
      expect(skills.totalUnlocked).toBe(1);
    });

    it('returns effects for a skill and active effects with source metadata', () => {
      const { hunter, skills } = setup();
      setLevel(hunter, 5);
      hunter.state.statPoints = 5;

      expect(skills.getSkillEffects('unknown')).toEqual([]);
      expect(skills.getSkillEffects('iron_will')).toEqual(getSkillById('iron_will')!.effects);
      expect(skills.getActiveEffects()).toEqual([]);

      skills.unlockSkill('iron_will');
      const active = skills.getActiveEffects();
      expect(active).toHaveLength(1);
      expect(active[0]).toMatchObject({
        source: 'Iron Will',
        skillId: 'iron_will',
        type: 'xp_multiplier',
        value: 0.05,
      });
    });
  });

  describe('load / persistence', () => {
    it('loads persisted unlock state and exposes availablePoints from the hunter', () => {
      const { hunter, skills } = setup();
      hunter.state.statPoints = 2;
      skills.load({ unlockedSkills: ['iron_will', 'body_hardening'], allocatedPoints: 2, availablePoints: 99 });
      expect(skills.unlockedSkills).toEqual(['iron_will', 'body_hardening']);
      expect(skills.allocatedPoints).toBe(2);
      expect(skills.availablePoints).toBe(2);
      expect(skills.getPersistedState()).toEqual({
        unlockedSkills: ['iron_will', 'body_hardening'],
        allocatedPoints: 2,
        availablePoints: 2,
      });
    });

    it('handles an empty load gracefully', () => {
      const { skills } = setup();
      skills.load({ unlockedSkills: [], allocatedPoints: 0, availablePoints: 0 });
      expect(skills.unlockedSkills).toEqual([]);
      const snapshot = skills.getPersistedState();
      snapshot.unlockedSkills.push('mutated');
      expect(skills.unlockedSkills).toEqual([]);
    });
  });
});
