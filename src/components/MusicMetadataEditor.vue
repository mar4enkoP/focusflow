<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useMusicStore } from '@/stores/music'
import { useWorkspaceAccessStore } from '@/stores/workspaceAccess'
import { decodeSource, fragment, wav, waveform } from '@/audio/audioFragment'
import { musicMetadata } from '@/audio/musicMetadata'
import { validMusicFile } from '@/audio/musicLibrary'
import { t } from '@/i18n'
import MusicArtwork from './MusicArtwork.vue'
import AppIcon from './AppIcon.vue'
import AudioWaveform from './AudioWaveform.vue'
const props = defineProps<{ file?: File; trackId?: string; category: 'music' | 'atmosphere' }>()
const emit = defineEmits<{ close: [] }>()
const music = useMusicStore()
const access = useWorkspaceAccessStore()
const existing = music.files.find((item) => item.id === props.trackId)
const name = ref(existing?.name ?? props.file?.name ?? '')
const artist = ref(existing?.artist ?? '')
const artwork = shallowRef(existing?.artwork)
const coverInput = ref<HTMLInputElement>()
const titleInput = ref<HTMLInputElement>()
const step = ref(1)
const loading = ref(false)
const error = ref('')
const source = shallowRef<AudioBuffer>()
const peaks = ref<number[]>([])
const start = ref(0)
const end = ref(0)
const generation = access.generation
let alive = true
let imageRevision = 0
const allowed = () => alive && access.canEdit && access.generation === generation
function change(edge: 'start' | 'end', value: number) {
  if (!allowed() || music.busy || !source.value || !Number.isFinite(value)) return
  const minimum = Math.min(0.01, source.value.duration)
  if (edge === 'start') start.value = Math.max(0, Math.min(value, end.value - minimum))
  else end.value = Math.min(source.value.duration, Math.max(start.value + minimum, value))
}
function numberInput(edge: 'start' | 'end', event: Event) {
  change(edge, (event.target as HTMLInputElement).valueAsNumber)
}
onMounted(async () => {
  titleInput.value?.focus()
  if (!props.file) return
  loading.value = true
  try {
    if (!validMusicFile(props.file)) throw new Error()
    const metadata = await musicMetadata(props.file)
    if (!allowed()) return
    name.value = metadata.name ?? name.value
    artist.value = metadata.artist ?? ''
    artwork.value = metadata.artwork
  } catch {
    if (alive) error.value = 'Choose playable audio up to 30 MB. Maximum 20 tracks.'
  } finally {
    if (alive) loading.value = false
  }
})
onBeforeUnmount(() => {
  alive = false
  music.endPreview()
  source.value = undefined
})
watch(
  () => [access.canEdit, access.generation],
  () => emit('close'),
)
watch([start, end], music.endPreview)
async function image(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const revision = ++imageRevision
  try {
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    )
      throw new Error()
    const bitmap = await createImageBitmap(file)
    const valid = bitmap.width * bitmap.height <= 8000000
    bitmap.close()
    if (!valid) throw new Error()
    if (allowed() && revision === imageRevision) {
      artwork.value = file
      error.value = ''
    }
  } catch {
    if (alive) error.value = 'Choose a PNG, JPEG or WebP image up to 2 MB.'
  }
}
async function next() {
  if (!allowed() || loading.value || music.busy || !name.value.trim()) return
  if (!props.file) {
    await save()
    return
  }
  loading.value = true
  error.value = ''
  try {
    if (!validMusicFile(props.file)) throw new Error()
    if (!source.value) {
      const buffer = await decodeSource(props.file)
      if (!allowed()) return
      source.value = buffer
      end.value = buffer.duration
      peaks.value = waveform(buffer, 120)
    }
    step.value = 2
  } catch {
    if (alive) error.value = 'Could not import music. Check the format, size and local storage.'
  } finally {
    if (alive) loading.value = false
  }
}
function processed() {
  if (!source.value || end.value <= start.value) throw new Error()
  return wav(fragment(source.value, start.value, end.value, source.value.duration, false))
}
async function preview() {
  if (!allowed()) return
  if (music.previewing === 'draft') {
    music.endPreview()
    return
  }
  try {
    await music.previewDraft(processed())
  } catch {
    error.value = 'Could not process this fragment.'
  }
}
async function save() {
  if (!allowed() || music.busy || loading.value) return
  error.value = ''
  music.endPreview()
  try {
    let saved: boolean | undefined
    if (props.file) {
      const full = start.value === 0 && end.value === source.value?.duration
      const file = full
        ? props.file
        : new File([processed()], name.value + '.wav', { type: 'audio/wav' })
      saved = await music.importFile(file, {
        name: name.value.trim(),
        artist: artist.value.trim(),
        artwork: artwork.value,
        category: props.category,
      })
    } else
      saved = await music.updateMetadata(props.trackId!, name.value, artist.value, artwork.value)
    if (saved && alive) emit('close')
    else if (alive) error.value = music.notice || 'Could not save this fragment.'
  } catch {
    error.value = 'Could not process this fragment.'
  }
}
</script>
<template>
  <section
    class="editor"
    :aria-label="t(props.file ? 'Import music' : 'Edit track')"
    @keydown.esc.stop="!music.busy && emit('close')"
  >
    <header>
      <div>
        <span class="eyebrow">{{ t(file ? 'Import music' : 'Edit track') }}</span>
        <h2>{{ name || t('Track details') }}</h2>
      </div>
      <button
        type="button"
        class="icon"
        :aria-label="t('Cancel')"
        :disabled="music.busy"
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <div
      v-if="file"
      class="steps"
      :class="{ second: step === 2 }"
      :aria-label="t(step === 1 ? 'Track details' : 'Audio fragment')"
    >
      <span :aria-current="step === 1 ? 'step' : undefined">{{ t('Track details') }}</span>
      <span :aria-current="step === 2 ? 'step' : undefined">{{ t('Audio fragment') }}</span>
    </div>
    <div class="step-stage" :class="{ reverse: step === 1 }">
      <Transition
        name="editor-step"
        mode="out-in"
        @before-leave="(element) => element.setAttribute('inert', '')"
        @after-enter="
          (element) =>
            element.querySelector<HTMLElement>('input:not([type=file]), [role=slider]')?.focus()
        "
      >
        <form v-if="step === 1" key="details" @submit.prevent="next">
          <div class="details">
            <button
              type="button"
              class="cover"
              :disabled="loading || music.busy"
              :aria-label="t('Choose cover image')"
              @click="coverInput?.click()"
            >
              <MusicArtwork v-if="artwork" :artwork="artwork" /><AppIcon
                v-else
                name="music"
              /><span>{{ t('Cover image') }}</span>
            </button>
            <div class="fields">
              <label
                >{{ t('Track title')
                }}<input
                  ref="titleInput"
                  v-model="name"
                  maxlength="200"
                  required
                  :disabled="loading || music.busy" /></label
              ><label
                >{{ t('Artist')
                }}<input v-model="artist" maxlength="200" :disabled="loading || music.busy"
              /></label>
            </div>
          </div>
          <input
            ref="coverInput"
            class="file-input"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            @change="image"
          />
          <footer>
            <button type="button" :disabled="music.busy" @click="emit('close')">
              {{ t('Cancel') }}</button
            ><button :disabled="loading || music.busy || !name.trim()">
              {{ t(loading ? 'Decoding audio…' : file ? 'Choose fragment' : 'Save track details')
              }}<AppIcon name="arrow" />
            </button>
          </footer>
        </form>
        <div v-else key="fragment" class="fragment-step">
          <p>{{ t('Keep the full track or choose a fragment.') }}</p>
          <AudioWaveform
            :peaks="peaks"
            :duration="source!.duration"
            :start="start"
            :end="end"
            :disabled="music.busy"
            @change="change"
          />
          <div class="range-fields">
            <label
              >{{ t('Fragment start')
              }}<input
                type="number"
                min="0"
                :max="end - 0.01"
                step="1"
                :value="Math.round(start)"
                :disabled="music.busy"
                @input="numberInput('start', $event)"
            /></label>
            <label
              >{{ t('Fragment end')
              }}<input
                type="number"
                :min="start + 0.01"
                :max="Math.ceil(source!.duration)"
                step="1"
                :value="Math.round(end)"
                :disabled="music.busy"
                @input="numberInput('end', $event)"
            /></label>
            <div class="duration">
              <span>{{ t('Fragment length') }}</span
              ><strong>{{ Math.round(end - start) }} s</strong>
            </div>
          </div>
          <footer>
            <button
              :disabled="music.busy"
              @click="
                () => {
                  music.endPreview()
                  step = 1
                }
              "
            >
              {{ t('Back') }}</button
            ><button :disabled="music.busy || end <= start" @click="preview">
              {{ t(music.previewing === 'draft' ? 'Stop preview' : 'Preview music') }}</button
            ><button :disabled="music.busy || end <= start" @click="save">
              {{ t(music.busy ? 'Importing music…' : 'Save import') }}
            </button>
          </footer>
        </div>
      </Transition>
    </div>
    <p v-if="error" role="status">{{ t(error) }}</p>
  </section>
</template>
<style scoped lang="scss">
@use '@/assets/audioEditor';
.editor {
  display: flex;
  flex-direction: column;
  height: 100%;
  gap: 24px;
  min-width: 0;
}
header .icon {
  width: 34px;
  height: 34px;
  min-height: 34px;
  padding: 8px;
  flex-shrink: 0;
  background: transparent;
  border-color: transparent;
  box-shadow: none;
}
.steps {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding-top: 12px;
  span {
    font-size: 10px;
    color: var(--muted);
    transition: color 360ms ease;
    &[aria-current] {
      color: var(--text);
    }
  }
  &::before {
    content: '';
    position: absolute;
    inset: 0 0 auto;
    height: 3px;
    border-radius: 3px;
    background: linear-gradient(
      to right,
      #ffffff15 calc(50% - 4px),
      transparent calc(50% - 4px),
      transparent calc(50% + 4px),
      #ffffff15 calc(50% + 4px)
    );
  }
  &::after {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: calc(50% - 4px);
    height: 3px;
    border-radius: 3px;
    background: var(--text);
    box-shadow: 0 0 10px #ffffff20;
    transition: transform 480ms var(--motion-ease);
  }
  &.second::after {
    transform: translateX(calc(100% + 8px));
  }
}
.step-stage {
  flex: 1;
  min-height: 0;
  display: grid;
}
form,
.fragment-step {
  grid-area: 1 / 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.details {
  display: grid;
  grid-template-columns: 156px minmax(0, 1fr);
  gap: 28px;
  align-items: center;
  margin: auto 0;
}
.cover {
  position: relative;
  width: 156px;
  height: 156px;
  padding: 0;
  overflow: hidden;
  border-radius: 18px;
  background: radial-gradient(ellipse at 30% 0, #ffffff10, transparent 70%), var(--glass-fill);
  > svg {
    width: 36px;
    height: 36px;
    opacity: 0.6;
  }
  span {
    position: absolute;
    bottom: 0;
    inset-inline: 0;
    padding: 10px 4px;
    font-size: 10px;
    background: #16141980;
    backdrop-filter: blur(12px);
  }
}
.fields {
  display: grid;
  gap: 20px;
  min-width: 0;
}
.range-fields {
  display: grid;
  grid-template-columns: 1fr 1fr 0.8fr;
  gap: 14px;
  margin-top: 20px;
}
.duration strong {
  display: flex;
  align-items: center;
  color: var(--text);
  font-size: 16px;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}
.editor-step-enter-active,
.editor-step-leave-active {
  transition:
    opacity 180ms ease,
    transform 260ms var(--motion-ease);
}
.editor-step-enter-from {
  opacity: 0;
  transform: translateX(18px);
}
.editor-step-leave-to {
  opacity: 0;
  transform: translateX(-18px);
}
.reverse {
  .editor-step-enter-from {
    transform: translateX(-18px);
  }
  .editor-step-leave-to {
    transform: translateX(18px);
  }
}
@media (max-width: 460px) {
  .editor {
    gap: 20px;
  }
  .details {
    grid-template-columns: 100px minmax(0, 1fr);
    gap: 16px;
  }
  .cover {
    width: 100px;
    height: 132px;
    border-radius: 14px;
  }
  .fields {
    gap: 16px;
  }
  .range-fields {
    gap: 8px;
    grid-template-columns: 1fr 1fr;
    .duration {
      grid-column: 1 / -1;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
  }
}
</style>
