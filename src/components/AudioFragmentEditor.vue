<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { t } from '@/i18n'
import AudioWaveform from './AudioWaveform.vue'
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
const limit = notifications.audibleMode === 'chime' ? 5 : 30
const generation = access.generation
let alive = true
const duration = computed(() => source.value?.duration ?? 0)
const minimum = computed(() => Math.min(0.01, duration.value))
const allowed = computed(() => access.canEdit && access.generation === generation && !saving.value)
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
      <div class="heading">
        <span class="eyebrow">{{ t('Import sound') }}</span>
        <h2>{{ file.name }}</h2>
      </div>
      <button type="button" :disabled="saving" @click="emit('close')">{{ t('Cancel') }}</button>
    </header>
    <p v-if="loading" role="status">{{ t('Decoding audio…') }}</p>
    <template v-if="source">
      <p class="hint">
        {{ t('Drag the edges or enter times in seconds.') }} {{ t('Maximum fragment') }}:
        {{ limit }} s
      </p>
      <AudioWaveform
        :peaks="peaks"
        :duration="duration"
        :start="start"
        :end="end"
        :disabled="!allowed"
        @change="change"
      />
      <div class="times">
        <label
          >{{ t('Fragment start')
          }}<input
            type="number"
            step="1"
            min="0"
            :max="duration - minimum"
            :value="Math.round(start)"
            :disabled="!allowed"
            @input="numberInput('start', $event)"
        /></label>
        <label
          >{{ t('Fragment end')
          }}<input
            type="number"
            step="1"
            :min="start + minimum"
            :max="Math.min(duration, start + limit)"
            :value="Math.round(end)"
            :disabled="!allowed"
            @input="numberInput('end', $event)"
        /></label>
        <label
          >{{ t('Fragment length')
          }}<input
            type="number"
            step="1"
            :min="minimum"
            :max="Math.min(limit, duration - start)"
            :value="Math.round(end - start)"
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
@use '@/assets/audioEditor';
.fragment-editor {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-width: 0;
  gap: 22px;
}
header button {
  flex-shrink: 0;
}
.hint {
  margin-top: 2px;
}
.times {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}
.normalize {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
}
.normalize input {
  appearance: none;
  position: relative;
  width: 30px;
  height: 18px;
  margin: 0;
  border: 1px solid var(--glass-edge);
  border-radius: 12px;
  background: var(--glass-fill);
  transition: background 250ms ease;
  &::before {
    content: '';
    position: absolute;
    width: 10px;
    height: 10px;
    top: 3px;
    left: 3px;
    border-radius: 50%;
    background: var(--muted);
    transition:
      transform 250ms var(--motion-ease),
      background 250ms ease;
  }
  &:checked {
    background: var(--glass-hover);
    &::before {
      transform: translateX(12px);
      background: var(--text);
    }
  }
}

// Let the waveform absorb height changes instead of pushing actions outside the panel.
.fragment-editor {
  min-height: 0;
  gap: clamp(6px, 2.5cqh, 14px);
}
.fragment-editor > :not(.audio-waveform) {
  flex-shrink: 0;
}
.fragment-editor :deep(.audio-waveform) {
  flex: 1 1 100px;
  min-height: 48px;
  padding-top: 6px;
  display: flex;
  flex-direction: column;
}
.fragment-editor :deep(.waveform) {
  flex: 1;
  min-height: 24px;
  height: 0;
}
.fragment-editor :deep(.ruler) {
  margin-top: 8px;
}
.actions {
  padding-top: 4px;
  margin-top: 0;
}
@container (max-height: 380px) {
  h2 {
    font-size: 17px;
    margin-top: 4px;
  }
  .times input {
    padding: 7px 10px;
  }
  .times label {
    gap: 4px;
  }
  .hint {
    font-size: 10px;
  }
}
@media (max-width: 460px) {
  .times {
    gap: 8px;
  }
}
</style>
