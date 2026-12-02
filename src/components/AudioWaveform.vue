<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { t } from '@/i18n'
const props = defineProps<{
  peaks: number[]
  duration: number
  start: number
  end: number
  disabled?: boolean
}>()
const emit = defineEmits<{ change: [edge: 'start' | 'end', value: number] }>()
const svg = ref<SVGSVGElement>()
const clip = useId()
let dragging: 'start' | 'end' | undefined
const left = computed(() => (props.duration ? (props.start / props.duration) * 600 : 0))
const right = computed(() => (props.duration ? (props.end / props.duration) * 600 : 0))
const path = computed(() =>
  props.peaks
    .map(
      (peak, i) =>
        `M${(i * 600) / props.peaks.length + 1} ${60 - peak * 46}v${Math.max(2, peak * 92)}`,
    )
    .join(' '),
)
function change(edge: 'start' | 'end', value: number) {
  if (!props.disabled && props.duration > 0)
    emit('change', edge, Math.max(0, Math.min(props.duration, value)))
}
function position(event: PointerEvent) {
  if (!dragging || !svg.value) return
  const bounds = svg.value.getBoundingClientRect()
  if (bounds.width)
    change(dragging, Math.round(((event.clientX - bounds.left) / bounds.width) * props.duration))
}
function begin(edge: 'start' | 'end', event: PointerEvent) {
  if (props.disabled) return
  dragging = edge
  svg.value?.setPointerCapture(event.pointerId)
  position(event)
}
function keyboard(edge: 'start' | 'end', event: KeyboardEvent) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  const value = edge === 'start' ? props.start : props.end
  change(
    edge,
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? props.duration
        : value + (event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 5 : 1),
  )
}
function time(value: number) {
  const seconds = Math.round(value)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
</script>
<template>
  <div class="audio-waveform">
    <svg
      ref="svg"
      viewBox="0 0 600 120"
      preserveAspectRatio="none"
      :aria-label="t('Audio waveform')"
      class="waveform"
      @pointermove="position"
      @pointerup="dragging = undefined"
      @pointercancel="dragging = undefined"
      @lostpointercapture="dragging = undefined"
    >
      <defs>
        <clipPath :id="clip">
          <rect :x="left" :width="Math.max(0, right - left)" height="120" />
        </clipPath>
      </defs>
      <path :d="path" class="wave muted" />
      <rect
        :x="left"
        y="1"
        :width="Math.max(1, right - left)"
        height="118"
        rx="8"
        class="selection"
      />
      <path :d="path" class="wave selected" :clip-path="`url(#${clip})`" />
      <g
        v-for="edge in ['start', 'end'] as const"
        :key="edge"
        role="slider"
        :tabindex="disabled ? -1 : 0"
        :aria-label="t(edge === 'start' ? 'Fragment start' : 'Fragment end')"
        :aria-valuemin="edge === 'start' ? 0 : start"
        :aria-valuemax="edge === 'start' ? end : duration"
        :aria-valuenow="edge === 'start' ? start : end"
        :aria-valuetext="time(edge === 'start' ? start : end)"
        :aria-disabled="disabled"
        @pointerdown.prevent="begin(edge, $event)"
        @keydown="keyboard(edge, $event)"
      >
        <rect
          :x="(edge === 'start' ? left : right) - 12"
          y="0"
          width="24"
          height="120"
          fill="transparent"
        />
        <line
          :x1="edge === 'start' ? left : right"
          :x2="edge === 'start' ? left : right"
          y1="8"
          y2="112"
          class="edge"
        />
        <rect
          :x="(edge === 'start' ? left : right) - 3"
          y="47"
          width="6"
          height="26"
          rx="3"
          class="grip"
        />
      </g>
    </svg>
    <div class="ruler" aria-hidden="true">
      <span>0:00</span><span>{{ time(duration / 2) }}</span
      ><span>{{ time(duration) }}</span>
    </div>
  </div>
</template>
<style scoped lang="scss">
.audio-waveform {
  padding: 18px 12px 0;
  min-width: 0;
}
.waveform {
  display: block;
  width: 100%;
  height: clamp(100px, 17vh, 156px);
  overflow: visible;
  touch-action: none;
}
.wave {
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
}
.muted {
  opacity: 0.18;
}
.selected {
  opacity: 0.85;
}
.selection {
  fill: #ffffff09;
  stroke: var(--form-glass-edge);
}
.edge {
  stroke: var(--text);
  stroke-width: 1;
  opacity: 0.7;
}
.grip {
  fill: var(--text);
}
g {
  cursor: ew-resize;
}
g:focus-visible {
  outline: none;
  .edge {
    stroke-width: 3;
  }
  .grip {
    filter: drop-shadow(0 0 4px #ffffff90);
  }
}
.ruler {
  display: flex;
  justify-content: space-between;
  margin-top: 12px;
  color: var(--muted);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}
</style>
