<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef, nextTick, watch, useId } from 'vue'
import { useMusicStore } from '@/stores/music'
import { useWorkspaceAccessStore } from '@/stores/workspaceAccess'
import { t } from '@/i18n'
import MusicMetadataEditor from './MusicMetadataEditor.vue'
import SettingsSurface from './SettingsSurface.vue'
import AppIcon from './AppIcon.vue'
const music = useMusicStore()
const access = useWorkspaceAccessStore()
function chooseCategory(kind: 'music' | 'atmosphere') {
  music.endPreview()
  editing.value = undefined
  draft.value = undefined
  music.category = kind
}
const importRevision = ref(0)
const draft = shallowRef<File>()
const editing = ref<string>()
const importButton = ref<HTMLButtonElement>()
const volumeId = useId()
let returnFocus: HTMLElement | undefined
async function closeEditor() {
  draft.value = undefined
  editing.value = undefined
  await nextTick()
  ;(returnFocus?.isConnected ? returnFocus : importButton.value)?.focus()
}
function editTrack(id: string, event: Event) {
  music.endPreview()
  returnFocus = event.currentTarget as HTMLElement
  draft.value = undefined
  editing.value = id
}
watch(
  () => [access.canEdit, access.generation],
  () => {
    draft.value = undefined
    editing.value = undefined
  },
)
const input = ref<HTMLInputElement>()
function importTrack(event: Event) {
  const control = event.target as HTMLInputElement
  const file = control.files?.[0]
  if (file) {
    music.endPreview()
    returnFocus = importButton.value
    editing.value = undefined
    importRevision.value++
    draft.value = file
  }
  control.value = ''
}
onBeforeUnmount(music.endPreview)
</script>
<template>
  <div class="music-settings">
    <div class="mode-toolbar">
      <div
        class="library-tabs"
        :class="{ atmosphere: music.category === 'atmosphere' }"
        role="group"
        :aria-label="t('Music library')"
      >
        <button
          v-for="kind in ['music', 'atmosphere'] as const"
          :key="kind"
          type="button"
          :aria-pressed="music.category === kind"
          @click="chooseCategory(kind)"
        >
          {{ t(kind === 'music' ? 'Music' : 'Atmosphere') }}
        </button>
      </div>
      <button
        class="music-power"
        type="button"
        :aria-label="t(music.enabled ? 'Disable music' : 'Enable music')"
        :aria-pressed="music.enabled"
        :disabled="!access.canEdit"
        @click="music.setEnabled(!music.enabled)"
      >
        <AppIcon name="music" /><svg
          viewBox="0 0 24 24"
          class="mute-slash"
          :class="{ muted: !music.enabled }"
          aria-hidden="true"
        >
          <path d="m4 4 16 16" pathLength="1" />
        </svg>
      </button>
    </div>
    <Transition name="library-content" mode="out-in"
      ><div :key="music.category">
        <div class="tracks" role="group" :aria-label="t('Music library')">
          <div
            v-for="track in music.visibleTracks.filter(
              (item) => music.category === 'music' || !item.id.startsWith('music:'),
            )"
            :key="track.id"
            class="track"
            :class="{ selected: music.selected === track.id }"
          >
            <button
              class="track-name"
              type="button"
              :disabled="!access.canEdit"
              :aria-pressed="music.selected === track.id"
              @click="music.select(track.id)"
            >
              <span class="dot" aria-hidden="true"></span
              ><span>{{ track.id.startsWith('music:') ? track.name : t(track.name) }}</span>
            </button>
            <button
              type="button"
              :disabled="!access.canEdit"
              :aria-label="`${t(music.previewing === track.id ? 'Stop preview' : 'Preview music')}: ${track.name}`"
              @click="music.preview(track.id)"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path v-if="music.previewing === track.id" d="M8 6v12M16 6v12" />
                <path v-else d="m9 6 9 6-9 6z" />
              </svg>
            </button>
            <button
              v-if="track.id.startsWith('music:')"
              type="button"
              :disabled="!access.canEdit || music.busy"
              :aria-label="`${t('Edit track')}: ${track.name}`"
              @click="editTrack(track.id, $event)"
            >
              <AppIcon name="edit" />
            </button>
            <button
              v-if="track.id.startsWith('music:')"
              type="button"
              :disabled="!access.canEdit || music.busy"
              :aria-label="`${t('Delete track')}: ${track.name}`"
              @click="music.remove(track.id)"
            >
              <AppIcon name="trash" />
            </button>
          </div>
        </div>
        <SettingsSurface
          spacious
          v-if="draft || editing"
          v-slot="{ close }"
          :busy="music.busy"
          :title="t(draft ? 'Import music' : 'Edit track')"
          @close="!music.busy && closeEditor()"
        >
          <MusicMetadataEditor
            :key="draft ? `import-${importRevision}` : editing"
            :file="draft"
            :track-id="editing"
            :category="music.category"
            @close="close"
          />
        </SettingsSurface>
        <div v-else-if="music.category === 'music'" key="import">
          <button
            ref="importButton"
            class="import"
            type="button"
            :disabled="!access.canEdit || music.busy"
            @click="input?.click()"
          >
            <AppIcon name="up" />{{ t('Import music') }}
          </button>
          <p class="hint">{{ t('Browser-supported audio · up to 30 MB · 20 tracks') }}</p>
        </div>
        <input ref="input" class="file-input" type="file" @change="importTrack" /></div
    ></Transition>
    <div class="music-volume">
      <label :for="volumeId">{{ t('Volume') }}</label
      ><input
        :id="volumeId"
        type="range"
        min="0"
        max="100"
        :disabled="!access.canEdit"
        :value="Math.round(music.volume * 100)"
        @input="music.setVolume(Number(($event.target as HTMLInputElement).value) / 100)"
      /><output :for="volumeId">{{ Math.round(music.volume * 100) }}%</output>
    </div>
    <p v-if="music.notice" role="status" class="hint">{{ t(music.notice) }}</p>
  </div>
</template>
<style scoped lang="scss">
.mode-toolbar {
  display: flex;
  gap: 12px;
  align-items: center;
}
.library-tabs {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: 1fr 1fr;
  flex: 1;
  min-width: 0;
  padding: 4px;
  border-radius: 24px;
  background: #ffffff04;
  &::before {
    content: '';
    position: absolute;
    z-index: -1;
    inset: 4px auto 4px 4px;
    width: calc(50% - 4px);
    border-radius: 22px;
    background: linear-gradient(130deg, #ffffff14, #ffffff05);
    border: 1px solid #ffffff20;
    box-shadow: inset 0 1px 0 #ffffff18;
    transition: transform 560ms var(--motion-ease);
  }
  &.atmosphere::before {
    transform: translateX(100%);
  }
  button {
    height: 42px;
    min-width: 0;
    padding: 0 6px;
    border: 0;
    border-radius: 22px;
    font-size: 12px;
    color: var(--muted);
    &[aria-pressed='true'] {
      color: var(--text);
    }
    &:hover {
      background: transparent;
    }
  }
}
.music-power {
  position: relative;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: 50%;
  background: var(--glass-fill);
  border: 1px solid var(--glass-edge);
  box-shadow: var(--glass-highlight);
  &[aria-pressed='false'] {
    background: #ffffff0b;
    border-color: #ffffff20;
  }
  .mute-slash {
    position: absolute;
    inset: 11px;
    path {
      stroke-dasharray: 1;
      stroke-dashoffset: 1;
      transition: stroke-dashoffset 400ms ease;
    }
    &.muted path {
      stroke-dashoffset: 0;
    }
  }
}
button svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
}
.track > button:not(.track-name) {
  width: 32px;
  min-width: 32px;
  padding: 6px;
}
.music-volume {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 20px;
  font-size: 10px;
  color: var(--muted);
  input {
    flex: 1;
    min-width: 0;
    width: 100%;
    appearance: none;
    padding: 0;
    border: 0;
    background: transparent;
    height: 28px;
    &::-webkit-slider-runnable-track {
      height: 2px;
      background: #ffffff25;
    }
    &::-webkit-slider-thumb {
      appearance: none;
      width: 12px;
      height: 12px;
      margin-top: -5px;
      border-radius: 50%;
      background: #d5cdd0;
      border: 1px solid #ffffff70;
    }
    &::-moz-range-track {
      height: 2px;
      background: #ffffff25;
    }
    &::-moz-range-thumb {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: #d5cdd0;
      border: 1px solid #ffffff70;
    }
  }
  output {
    width: 30px;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
}
.library-content-enter-active,
.library-content-leave-active {
  transition:
    opacity 260ms ease,
    transform 360ms var(--motion-ease);
}
.library-content-enter-from,
.library-content-leave-to {
  opacity: 0;
  transform: translateY(4px);
}
@media (prefers-reduced-motion: reduce) {
  *,
  *::before {
    transition: none !important;
  }
}

.music-settings {
  min-width: 0;
  margin-top: 18px;
}
.hint {
  color: var(--muted);
  font-size: 11px;
  line-height: 1.65;
}
.tracks {
  margin: 18px 0;
  max-height: 220px;
  overflow-y: auto;
  scrollbar-width: thin;
}
.track {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 46px;
  border-radius: 12px;
  transition: background 400ms ease;
}
.selected {
  background: linear-gradient(90deg, #ffffff0b, transparent);
}
button {
  background: transparent;
  border-color: transparent;
  border-radius: 10px;
  min-width: 36px;
}
.track-name {
  flex: 1;
  min-width: 0;
  justify-content: flex-start;
  font-size: 12px;
  span:last-child {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
.dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--muted);
  opacity: 0.3;
  flex-shrink: 0;
}
.selected .dot {
  opacity: 1;
  background: var(--text);
  box-shadow: 0 0 10px #ffffff50;
}
.import {
  background: var(--glass-fill);
  border-color: var(--glass-edge);
  font-size: 11px;
}
.file-input {
  display: none;
}
@media (prefers-reduced-motion: reduce) {
  .track {
    transition: none;
  }
}
</style>
