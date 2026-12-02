<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useMusicStore } from '@/stores/music'
import { useWorkspaceAccessStore } from '@/stores/workspaceAccess'
import { decodeSource, fragment, wav, waveform } from '@/audio/audioFragment'
import { musicMetadata } from '@/audio/musicMetadata'
import { validMusicFile } from '@/audio/musicLibrary'
import { t } from '@/i18n'
import MusicArtwork from './MusicArtwork.vue'
import AppIcon from './AppIcon.vue'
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
const path = computed(() =>
  peaks.value
    .map((peak, i) => `M${i * 3 + 1} ${32 - peak * 26}v${Math.max(1, peak * 52)}`)
    .join(' '),
)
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
      <span>{{ t(step === 1 ? 'Track details' : 'Audio fragment') }}</span
      ><span v-if="file" class="step">{{ step }} / 2</span
      ><button
        type="button"
        class="icon"
        :aria-label="t('Cancel')"
        :disabled="music.busy"
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <Transition name="editor-step" mode="out-in">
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
      <div v-else key="fragment">
        <p>{{ t('Keep the full track or choose a fragment.') }}</p>
        <svg class="waveform" viewBox="0 0 360 64" role="img" :aria-label="t('Audio waveform')">
          <path :d="path" stroke="currentColor" opacity=".35" />
          <rect
            :x="(start / source!.duration) * 360"
            :width="((end - start) / source!.duration) * 360"
            height="64"
            rx="8"
            fill="currentColor"
            opacity=".1"
          />
        </svg>
        <div class="range-fields">
          <label
            >{{ t('Fragment start')
            }}<input
              v-model.number="start"
              type="number"
              min="0"
              :max="end - 0.01"
              step="0.01"
              :disabled="music.busy" /><input
              v-model.number="start"
              type="range"
              min="0"
              :max="Math.max(0, end - 0.01)"
              step="0.01"
              :disabled="music.busy"
              :aria-label="t('Fragment start')" /></label
          ><label
            >{{ t('Fragment end')
            }}<input
              v-model.number="end"
              type="number"
              :min="start + 0.01"
              :max="source!.duration"
              step="0.01"
              :disabled="music.busy" /><input
              v-model.number="end"
              type="range"
              :min="start + 0.01"
              :max="source!.duration"
              step="0.01"
              :disabled="music.busy"
              :aria-label="t('Fragment end')"
          /></label>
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
    <p v-if="error" role="status">{{ t(error) }}</p>
  </section>
</template>
<style scoped lang="scss">
.editor {
  padding: 16px;
  border: 1px solid var(--form-glass-edge);
  border-radius: 18px;
  background: var(--form-glass-fill);
  box-shadow: var(--form-glass-highlight);
  font-size: 11px;
}
header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 18px;
  font-size: 12px;
  .step {
    margin-left: auto;
    color: var(--muted);
    font-size: 10px;
  }
  .icon {
    margin-left: auto;
    width: 28px;
    height: 28px;
    padding: 5px;
    background: transparent;
    border: 0;
  }
}
.details {
  display: flex;
  align-items: center;
  gap: 16px;
}
.cover {
  position: relative;
  flex: 0 0 84px;
  width: 84px;
  height: 100px;
  padding: 0;
  overflow: hidden;
  border-radius: 14px;
  background: var(--glass-fill);
  border: 1px solid var(--glass-edge);
  > svg {
    width: 26px;
    height: 26px;
    opacity: 0.5;
  }
  span {
    position: absolute;
    bottom: 0;
    inset-inline: 0;
    padding: 5px 2px;
    font-size: 9px;
    background: #141217b0;
  }
}
.fields {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 12px;
}
label {
  display: grid;
  gap: 6px;
  color: var(--muted);
  font-size: 10px;
}
input:not([type='range']) {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  background: #ffffff04;
  border: 1px solid var(--glass-edge);
  border-radius: 9px;
  padding: 8px 10px;
  color: var(--text);
  font: inherit;
  font-size: 12px;
}
.file-input {
  display: none;
}
footer {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 18px;
  button {
    border-radius: 10px;
    font-size: 10px;
    background: var(--glass-fill);
    border-color: var(--glass-edge);
    svg {
      width: 14px;
      height: 14px;
    }
  }
}
p {
  color: var(--muted);
  font-size: 10px;
  line-height: 1.6;
}
.waveform {
  display: block;
  width: 100%;
  height: 64px;
  color: var(--text);
  margin: 14px 0;
}
.range-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  input[type='range'] {
    width: 100%;
    accent-color: #bdb2b6;
  }
}
.editor-step-enter-active,
.editor-step-leave-active {
  transition:
    opacity 220ms ease,
    transform 320ms var(--motion-ease);
}
.editor-step-enter-from,
.editor-step-leave-to {
  opacity: 0;
  transform: translateY(4px);
}
@media (prefers-reduced-motion: reduce) {
  * {
    transition: none !important;
  }
}
</style>
