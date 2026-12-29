<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useId } from 'vue';
import { useSkillsStore } from '../../stores/skills';
import SkillNode from './SkillNode.vue';
import Button from '../ui/Button.vue';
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
const markerId = `skill-arrow-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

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

const TREE_WIDTH = 800;
const TREE_HEIGHT = 820;
const NODE_SIZE = 80;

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

function clampScale(value: number): number {
  return Math.min(Math.max(value, 0.5), 2);
}

function zoomAt(newScale: number, anchorX?: number, anchorY?: number) {
  const targetScale = clampScale(newScale);
  const rect = containerRef.value?.getBoundingClientRect();
  if (rect && anchorX !== undefined && anchorY !== undefined) {
    panOffset.value.x = anchorX - (anchorX - panOffset.value.x) * (targetScale / scale.value);
    panOffset.value.y = anchorY - (anchorY - panOffset.value.y) * (targetScale / scale.value);
  }
  scale.value = targetScale;
}

function zoomBy(factor: number) {
  const rect = containerRef.value?.getBoundingClientRect();
  zoomAt(scale.value * factor, rect ? rect.width / 2 : undefined, rect ? rect.height / 2 : undefined);
}

function handleWheel(e: WheelEvent) {
  const delta = e.deltaY > 0 ? 0.9 : 1.1;
  const rect = containerRef.value?.getBoundingClientRect();
  if (!rect) {
    zoomAt(scale.value * delta);
    return;
  }
  zoomAt(scale.value * delta, e.clientX - rect.left, e.clientY - rect.top);
}

function panBy(dx: number, dy: number) {
  panOffset.value.x += dx;
  panOffset.value.y += dy;
}

function handleKeydown(e: KeyboardEvent) {
  const step = e.shiftKey ? 120 : 40;
  switch (e.key) {
    case 'ArrowLeft':
      e.preventDefault();
      panBy(step, 0);
      break;
    case 'ArrowRight':
      e.preventDefault();
      panBy(-step, 0);
      break;
    case 'ArrowUp':
      e.preventDefault();
      panBy(0, step);
      break;
    case 'ArrowDown':
      e.preventDefault();
      panBy(0, -step);
      break;
    case '+':
    case '=':
      e.preventDefault();
      zoomBy(1.1);
      break;
    case '-':
    case '_':
      e.preventDefault();
      zoomBy(0.9);
      break;
    case '0':
      e.preventDefault();
      resetView();
      break;
  }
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

/** Centers the tree content in the visible canvas for the current container width. */
function resetView() {
  scale.value = 1;
  const rect = containerRef.value?.getBoundingClientRect();
  if (!rect) {
    panOffset.value = { x: 0, y: 0 };
    return;
  }
  // Node positions span x: 180..620 and y: 240..800 at scale 1.
  const contentLeft = 300 - 120 - NODE_SIZE / 2;
  const contentRight = 300 + 120 + NODE_SIZE * 1.5;
  const contentCenterX = (contentLeft + contentRight) / 2;
  panOffset.value = {
    x: rect.width / 2 - contentCenterX,
    y: Math.min(0, rect.height - TREE_HEIGHT),
  };
}

function getConnectionPath(from: Skill, to: Skill) {
  const fromPos = getNodePosition(from);
  const toPos = getNodePosition(to);

  const fromCenterX = fromPos.x + NODE_SIZE / 2;
  const fromBottom = fromPos.y + NODE_SIZE;
  const toCenterX = toPos.x + NODE_SIZE / 2;
  const toTop = toPos.y;

  return `M ${fromCenterX} ${fromBottom} C ${fromCenterX} ${fromBottom + 40}, ${toCenterX} ${toTop - 40}, ${toCenterX} ${toTop}`;
}

function handleSkillClick(skill: Skill) {
  emit('skill-click', skill);
}

onMounted(() => {
  void nextTick(resetView);
});
</script>

<template>
  <div class="relative">
    <!-- Controls -->
    <div class="flex items-center justify-between gap-3 flex-wrap mb-4 p-3 bg-hunter-bg border border-hunter-border rounded-xl">
      <div class="flex items-center gap-2">
        <span class="text-xs font-mono text-hunter-textMuted">{{ branch }} Branch</span>
        <span class="text-xs font-mono text-hunter-textMuted" :style="{ color: branchColor }">{{ skills.length }} skills</span>
      </div>
      <div class="flex items-center gap-2 flex-wrap">
        <Button variant="ghost" size="sm" @click="zoomBy(0.9)" class="text-hunter-textMuted hover:text-hunter-text px-3" aria-label="Zoom out">
          <span aria-hidden="true">−</span>
        </Button>
        <span class="text-xs font-mono text-hunter-textMuted min-w-[3ch] text-center" aria-live="off">{{ Math.round(scale * 100) }}%</span>
        <Button variant="ghost" size="sm" @click="zoomBy(1.1)" class="text-hunter-textMuted hover:text-hunter-text px-3" aria-label="Zoom in">
          <span aria-hidden="true">+</span>
        </Button>
        <Button variant="ghost" size="sm" @click="resetView" class="text-hunter-textMuted hover:text-hunter-text">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Reset View
        </Button>
      </div>
    </div>

    <!-- Tree Canvas -->
    <div
      ref="containerRef"
      class="tree-canvas relative bg-hunter-bg/50 border border-hunter-border/30 rounded-xl overflow-hidden touch-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hunter-primary"
      style="height: 800px;"
      role="group"
      tabindex="0"
      :aria-label="`${branch} skill tree. Use arrow keys to pan, plus and minus to zoom, and 0 to reset the view. Press Tab to move between skills.`"
      @wheel.prevent="handleWheel"
      @keydown="handleKeydown"
      @mousedown="handleMouseDown"
      @mousemove="handleMouseMove"
      @mouseup="handleMouseUp"
      @mouseleave="handleMouseUp"
      @touchstart="handleTouchStart"
      @touchmove.prevent="handleTouchMove"
      @touchend="handleTouchEnd"
      @touchcancel="handleTouchEnd"
    >
      <div
        class="absolute inset-0"
        :style="{
          transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${scale})`,
          transformOrigin: '0 0',
        }"
      >
        <!-- Connection Lines (SVG) -->
        <svg
          class="absolute top-0 left-0 pointer-events-none overflow-visible"
          :width="TREE_WIDTH"
          :height="TREE_HEIGHT"
          :viewBox="`0 0 ${TREE_WIDTH} ${TREE_HEIGHT}`"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <marker :id="markerId" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
              <polygon :fill="branchColor" points="0 0, 10 3.5, 0 7" />
            </marker>
          </defs>
          <g :stroke="branchColor" :stroke-opacity="0.3" stroke-width="2" fill="none" :marker-end="`url(#${markerId})`">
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
    <div class="mt-4 flex flex-wrap gap-4 text-xs font-mono text-hunter-textMuted" aria-label="Skill tree legend">
      <div class="flex items-center gap-1">
        <div class="w-3 h-3 rounded-full bg-hunter-primary" aria-hidden="true" />
        <span>Unlocked</span>
      </div>
      <div class="flex items-center gap-1">
        <div class="w-3 h-3 rounded-full border-2" aria-hidden="true" :style="{ borderColor: branchColor }" />
        <span>Available</span>
      </div>
      <div class="flex items-center gap-1">
        <div class="w-3 h-3 rounded-full border-2 border-dashed" aria-hidden="true" style="border-color: #64748b" />
        <span>Locked</span>
      </div>
      <div class="flex items-center gap-1">
        <div class="w-3 h-3 rounded-full bg-hunter-bg border-2" aria-hidden="true" style="border-color: #ef4444" />
        <span>Prereq Missing</span>
      </div>
    </div>
  </div>
</template>
