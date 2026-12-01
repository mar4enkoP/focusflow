<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { t } from '@/i18n'
import { decodeSource, fragment, wav, waveform } from '@/audio/audioFragment'
import { useNotificationsStore } from '@/stores/notifications'
import { useWorkspaceAccessStore } from '@/stores/workspaceAccess'
import { validAudioFile } from '@/audio/soundLibrary'
const props = defineProps<{ file: File }>()
const emit = defineEmits<{ close: [] }>()
const notifications = useNotificationsStore()
const access = useWorkspaceAccessStore()
const source = shallowRef<AudioBuffer>()
const peaks = ref<number[]>([])
const start = ref(0)
const end = ref(0)
const normalize = ref(false)
const error = ref('')
const loading = ref(true)
const saving = ref(false)
const svg = ref<SVGSVGElement>()
const limit = notifications.audibleMode === 'chime' ? 5 : 30
const generation = access.generation
let alive = true
let dragging: 'start' | 'end' | undefined
const duration = computed(() => source.value?.duration ?? 0)
const minimum = computed(() => Math.min(0.01, duration.value))
const left = computed(() => (duration.value ? (start.value / duration.value) * 400 : 0))
const right = computed(() => (duration.value ? (end.value / duration.value) * 400 : 0))
const allowed = computed(() => access.canEdit && access.generation === generation && !saving.value)
const path = computed(() =>
  peaks.value
    .map(
      (peak, i) =>
        `M${(i * 400) / peaks.value.length + 1} ${40 - peak * 30}v${Math.max(1, peak * 60)}`,
    )
    .join(' '),
)
onMounted(async () => {
  try {
    if (!validAudioFile(props.file)) throw new Error('size')
    const buffer = await decodeSource(props.file)
    if (!alive || !allowed.value) return
    source.value = buffer
    end.value = Math.min(limit, buffer.duration)
    peaks.value = waveform(buffer)
  } catch (reason) {
    if (alive)
      error.value =
        reason instanceof Error && reason.message === 'memory'
          ? 'This audio requires too much memory. Choose a smaller file.'
          : 'Could not decode audio. Choose a supported file up to 10 MB.'
  } finally {
    if (alive) loading.value = false
  }
})
onBeforeUnmount(() => {
  alive = false
  notifications.cancelPreview()
  source.value = undefined
  peaks.value = []
})
watch(
  () => [access.canEdit, access.generation, notifications.mode],
  () => {
    notifications.cancelPreview()
    emit('close')
  },
)
function change(edge: 'start' | 'end' | 'length', value: number) {
  if (!allowed.value || !Number.isFinite(value)) return
  notifications.cancelPreview()
  if (edge === 'start') {
    const length = end.value - start.value
    const next = Math.max(0, Math.min(value, duration.value - minimum.value))
    const keepEnd = next < end.value && end.value - next <= limit
    start.value = next
    if (!keepEnd)
      end.value = Math.min(duration.value, next + Math.min(limit, Math.max(minimum.value, length)))
  } else {
    end.value = Math.max(
      start.value + minimum.value,
      Math.min(
        edge === 'length' ? start.value + value : value,
        duration.value,
        start.value + limit,
      ),
    )
  }
}
function numberInput(edge: 'start' | 'end' | 'length', event: Event) {
  change(edge, (event.target as HTMLInputElement).valueAsNumber)
}
function position(event: PointerEvent) {
  if (!dragging || !svg.value) return
  const bounds = svg.value.getBoundingClientRect()
  change(dragging, ((event.clientX - bounds.left) / bounds.width) * duration.value)
}
function begin(edge: 'start' | 'end', event: PointerEvent) {
  if (!allowed.value) return
  dragging = edge
  svg.value?.setPointerCapture(event.pointerId)
  position(event)
}
function keyboard(edge: 'start' | 'end', event: KeyboardEvent) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  const value = edge === 'start' ? start.value : end.value
  change(
    edge,
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? duration.value
        : value + (event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 1 : 0.1),
  )
}
function processed() {
  return fragment(source.value!, start.value, end.value, limit, normalize.value)
}
async function preview() {
  if (!allowed.value || !source.value) return
  if (notifications.previewing === 'fragment') {
    notifications.cancelPreview()
    return
  }
  try {
    await notifications.previewFragment(processed())
  } catch {
    error.value = 'Could not process this fragment.'
  }
}
async function save() {
  if (!allowed.value || !source.value) return
  saving.value = true
  notifications.cancelPreview()
  try {
    const file = new File([wav(processed())], props.file.name.replace(/\.[^.]+$/, '') + '.wav', {
      type: 'audio/wav',
    })
    if (await notifications.importFile(file)) emit('close')
    else
      error.value =
        notifications.notice || notifications.storageNotice || 'Could not save this fragment.'
  } catch {
    error.value = 'Could not process this fragment.'
  } finally {
    if (alive) saving.value = false
  }
}
</script>

<template>
  <section class="fragment-editor" :aria-label="t('Audio fragment')" :aria-busy="loading || saving">
    <header>
      <span class="filename">{{ file.name }}</span
      ><button type="button" @click="emit('close')">{{ t('Cancel') }}</button>
    </header>
    <p v-if="loading" role="status">{{ t('Decoding audio…') }}</p>
    <template v-if="source">
      <p class="hint">
        {{ t('Drag the edges or enter times in seconds.') }} {{ t('Maximum fragment') }}:
        {{ limit }} s
      </p>
      <svg
        ref="svg"
        class="waveform"
        viewBox="0 0 400 80"
        preserveAspectRatio="none"
        :aria-label="t('Audio waveform')"
        @pointermove="position"
        @pointerup="dragging = undefined"
        @pointercancel="dragging = undefined"
        @lostpointercapture="dragging = undefined"
      >
        <path :d="path" class="wave" />
        <rect :x="left" y="2" :width="Math.max(1, right - left)" height="76" rx="4" class="range" />
        <g
          v-for="edge in ['start', 'end'] as const"
          :key="edge"
          role="slider"
          :tabindex="allowed ? 0 : -1"
          :aria-label="t(edge === 'start' ? 'Fragment start' : 'Fragment end')"
          :aria-valuemin="edge === 'start' ? 0 : start + minimum"
          :aria-valuemax="edge === 'start' ? duration - minimum : Math.min(duration, start + limit)"
          :aria-valuenow="edge === 'start' ? start : end"
          :aria-disabled="!allowed"
          @pointerdown.prevent="begin(edge, $event)"
          @keydown="keyboard(edge, $event)"
        >
          <rect
            :x="(edge === 'start' ? left : right) - 7"
            :y="edge === 'start' ? 40 : 0"
            width="14"
            height="40"
            fill="transparent"
          />
          <line
            :x1="edge === 'start' ? left : right"
            :x2="edge === 'start' ? left : right"
            y1="4"
            y2="76"
            class="handle"
          />
        </g>
      </svg>
      <div class="times">
        <label
          >{{ t('Fragment start')
          }}<input
            type="number"
            step="0.01"
            min="0"
            :max="duration - minimum"
            :value="Number(start.toFixed(3))"
            :disabled="!allowed"
            @input="numberInput('start', $event)"
        /></label>
        <label
          >{{ t('Fragment end')
          }}<input
            type="number"
            step="0.01"
            :min="start + minimum"
            :max="Math.min(duration, start + limit)"
            :value="Number(end.toFixed(3))"
            :disabled="!allowed"
            @input="numberInput('end', $event)"
        /></label>
        <label
          >{{ t('Fragment length')
          }}<input
            type="number"
            step="0.01"
            :min="minimum"
            :max="Math.min(limit, duration - start)"
            :value="Number((end - start).toFixed(3))"
            :disabled="!allowed"
            @input="numberInput('length', $event)"
        /></label>
      </div>
      <label class="normalize"
        ><input
          v-model="normalize"
          type="checkbox"
          :disabled="!allowed"
          @change="notifications.cancelPreview"
        />{{ t('Normalize volume') }}</label
      >
      <div class="actions">
        <button type="button" :disabled="!allowed" @click="preview">
          {{ t(notifications.previewing === 'fragment' ? 'Stop sound' : 'Preview sound') }}</button
        ><button type="button" :disabled="!allowed" @click="save">
          {{ t(saving ? 'Saving sound…' : 'Save fragment') }}
        </button>
      </div>
    </template>
    <p v-if="error" role="status">{{ t(error) }}</p>
  </section>
</template>

<style scoped lang="scss">
.fragment-editor {
  margin-top: 16px;
  padding: 14px;
  border: 1px solid var(--glass-edge);
  border-radius: 14px;
  background: var(--glass-fill);
  box-shadow: var(--glass-highlight);
  font-size: 11px;
}
header {
  display: flex;
  align-items: center;
  gap: 8px;
  justify-content: space-between;
}
.filename {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
button {
  border-radius: 9px;
  font-size: 11px;
  flex-shrink: 0;
}
p,
label {
  color: var(--muted);
  line-height: 1.6;
}
.waveform {
  display: block;
  width: 100%;
  height: 90px;
  overflow: visible;
  touch-action: none;
  margin: 14px 0;
}
.wave {
  stroke: var(--muted);
  stroke-width: 1;
  opacity: 0.5;
}
.range {
  fill: #ffffff10;
  stroke: var(--form-glass-edge);
}
.handle {
  stroke: var(--text);
  stroke-width: 2;
}
g {
  cursor: ew-resize;
}
g:focus-visible {
  outline: none;
  .handle {
    stroke-width: 4;
  }
}
.times {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.times input {
  display: block;
  width: 100%;
  min-width: 0;
  background: var(--form-glass-fill);
  border: 1px solid var(--form-glass-edge);
  border-radius: 7px;
  color: var(--text);
  padding: 7px 4px;
  font: inherit;
}
.normalize {
  display: flex;
  gap: 8px;
  align-items: center;
  margin: 12px 0;
}
.actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
@media (max-width: 380px) {
  .times {
    grid-template-columns: 1fr;
  }
}
</style>
