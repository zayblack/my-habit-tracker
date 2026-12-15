<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSkillsStore } from '../../stores/skills';
import SkillNode from './SkillNode.vue';
import type { Skill, SkillBranch, SkillTier } from '../../types/skills';
import { getBranchColor } from '../../types/skills';

const skillsStore = useSkillsStore();

const props = defineProps<{
  branch: SkillBranch;
  tierFilter: SkillTier | 'All';
}>();

const emit = defineEmits<{
  'skill-click': [skill: Skill];
}>();

const containerRef = ref<HTMLDivElement | null>(null);
const panOffset = ref({ x: 0, y: 0 });
const scale = ref(1);
const isPanning = ref(false);
const lastPanPoint = ref({ x: 0, y: 0 });

const skills = computed(() => {
  let filtered = skillsStore.skillsByBranch[props.branch] || [];
  if (props.tierFilter !== 'All') {
    filtered = filtered.filter(s => s.tier === props.tierFilter);
  }
  return filtered;
});

const connections = computed(() => {
  const conns: Array<{ from: Skill; to: Skill }> = [];
  for (const skill of skills.value) {
    for (const prereqId of skill.prerequisites) {
      const prereq = skills.value.find(s => s.id === prereqId);
      if (prereq) {
        conns.push({ from: prereq, to: skill });
      }
    }
  }
  return conns;
});

const branchColor = computed(() => getBranchColor(props.branch));

function getNodePosition(skill: Skill): { x: number; y: number } {
  const tierSpacing = 160;
  const nodeSpacing = 120;
  const baseX = 300;
  const baseY = 80;
  
  return {
    x: baseX + skill.position.x * nodeSpacing,
    y: baseY + skill.tier * tierSpacing,
  };
}

function handleWheel(e: WheelEvent) {
  e.preventDefault();
  const delta = e.deltaY > 0 ? 0.9 : 1.1;
  const newScale = Math.min(Math.max(scale.value * delta, 0.5), 2);
  
  const rect = containerRef.value?.getBoundingClientRect();
  if (rect) {
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    panOffset.value.x = mouseX - (mouseX - panOffset.value.x) * (newScale / scale.value);
    panOffset.value.y = mouseY - (mouseY - panOffset.value.y) * (newScale / scale.value);
  }
  
  scale.value = newScale;
}

function handleMouseDown(e: MouseEvent) {
  if (e.target === containerRef.value || (e.target as HTMLElement).classList.contains('tree-canvas')) {
    isPanning.value = true;
    lastPanPoint.value = { x: e.clientX, y: e.clientY };
    e.preventDefault();
  }
}

function handleMouseMove(e: MouseEvent) {
  if (isPanning.value) {
    const dx = e.clientX - lastPanPoint.value.x;
    const dy = e.clientY - lastPanPoint.value.y;
    panOffset.value.x += dx;
    panOffset.value.y += dy;
    lastPanPoint.value = { x: e.clientX, y: e.clientY };
  }
}

function handleMouseUp() {
  isPanning.value = false;
}

function handleTouchStart(e: TouchEvent) {
  if (e.target === containerRef.value || (e.target as HTMLElement).classList.contains('tree-canvas')) {
    isPanning.value = true;
    lastPanPoint.value = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    e.preventDefault();
  }
}

function handleTouchMove(e: TouchEvent) {
  if (isPanning.value && e.touches.length > 0) {
    const dx = e.touches[0].clientX - lastPanPoint.value.x;
    const dy = e.touches[0].clientY - lastPanPoint.value.y;
    panOffset.value.x += dx;
    panOffset.value.y += dy;
    lastPanPoint.value = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }
}

function handleTouchEnd() {
  isPanning.value = false;
}

function resetView() {
  panOffset.value = { x: 0, y: 0 };
  scale.value = 1;
}

function getConnectionPath(from: Skill, to: Skill) {
  const fromPos = getNodePosition(from);
  const toPos = getNodePosition(to);
  
  const midX = (fromPos.x + toPos.x) / 2;
  
  return `M ${fromPos.x} ${fromPos.y} Q ${midX} ${fromPos.y - 30} ${toPos.x} ${toPos.y}`;
}

function handleSkillClick(skill: Skill) {
  emit('skill-click', skill);
}
</script>

<template>
  <div class="relative">
    <!-- Controls -->
    <div class="flex items-center justify-between mb-4 p-3 bg-hunter-bg border border-hunter-border rounded-xl">
      <div class="flex items-center gap-2">
        <span class="text-xs font-mono text-hunter-textMuted">{{ branch }} Branch</span>
        <span class="text-xs font-mono text-hunter-textMuted" :style="{ color: branchColor }">{{ skills.length }} skills</span>
      </div>
      <div class="flex items-center gap-2">
        <Button variant="ghost" size="sm" @click="resetView" class="text-hunter-textMuted hover:text-hunter-text">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Reset View
        </Button>
        <span class="text-xs font-mono text-hunter-textMuted">{{ Math.round(scale * 100) }}%</span>
      </div>
    </div>

    <!-- Tree Canvas -->
    <div
      ref="containerRef"
      class="tree-canvas relative bg-hunter-bg/50 border border-hunter-border/30 rounded-xl overflow-hidden touch-none"
      style="height: 550px;"
      @wheel.passive="handleWheel"
      @mousedown="handleMouseDown"
      @mousemove="handleMouseMove"
      @mouseup="handleMouseUp"
      @mouseleave="handleMouseUp"
      @touchstart="handleTouchStart"
      @touchmove="handleTouchMove"
      @touchend="handleTouchEnd"
    >
      <div
        class="absolute inset-0"
        :style="{
          transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${scale})`,
          transformOrigin: '0 0',
        }"
      >
        <!-- Connection Lines (SVG) -->
        <svg class="absolute inset-0 pointer-events-none" :style="{ width: '100%', height: '100%' }">
          <defs>
            <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
              <polygon :fill="branchColor" points="0 0, 10 3.5, 0 7" />
            </marker>
          </defs>
          <g :stroke="branchColor" :stroke-opacity="0.3" stroke-width="2" fill="none" marker-end="url(#arrowhead)">
            <path
              v-for="conn in connections"
              :key="conn.from.id + '-' + conn.to.id"
              :d="getConnectionPath(conn.from, conn.to)"
            />
          </g>
        </svg>

        <!-- Skill Nodes -->
        <SkillNode
          v-for="skill in skills"
          :key="skill.id"
          :skill="skill"
          :position="getNodePosition(skill)"
          :is-unlocked="skillsStore.isUnlocked(skill.id)"
          :can-unlock="skillsStore.canUnlockSkill(skill.id)"
          :branch-color="branchColor"
          @click="handleSkillClick(skill)"
        />
      </div>
    </div>

    <!-- Legend -->
    <div class="mt-4 flex flex-wrap gap-4 text-xs font-mono text-hunter-textMuted">
      <div class="flex items-center gap-1">
        <div class="w-3 h-3 rounded-full bg-hunter-primary" />
        <span>Unlocked</span>
      </div>
      <div class="flex items-center gap-1">
        <div class="w-3 h-3 rounded-full border-2" :style="{ borderColor: branchColor }" />
        <span>Available</span>
      </div>
      <div class="flex items-center gap-1">
        <div class="w-3 h-3 rounded-full border-2 border-dashed" style="border-color: #64748b" />
        <span>Locked</span>
      </div>
      <div class="flex items-center gap-1">
        <div class="w-3 h-3 rounded-full bg-hunter-bg border-2" style="border-color: #ef4444" />
        <span>Prereq Missing</span>
      </div>
    </div>
  </div>
</template>