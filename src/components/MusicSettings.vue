<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useMusicStore } from '@/stores/music'
import { useWorkspaceAccessStore } from '@/stores/workspaceAccess'
import { t } from '@/i18n'
import MusicControls from './MusicControls.vue'
const music = useMusicStore()
const access = useWorkspaceAccessStore()
const input = ref<HTMLInputElement>()
function importTrack(event: Event) {
  const control = event.target as HTMLInputElement
  const file = control.files?.[0]
  if (file) void music.importFile(file)
  control.value = ''
}
onBeforeUnmount(music.endPreview)
</script>
<template>
  <div class="music-settings">
    <p class="hint">{{ t('Music follows your running focus timer. Previews last 15 seconds.') }}</p>
    <MusicControls />
    <div class="tracks" role="group" :aria-label="t('Music library')">
      <div
        v-for="track in music.tracks"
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
          {{ music.previewing === track.id ? 'Ⅱ' : '▷' }}
        </button>
        <button
          v-if="track.id.startsWith('music:')"
          type="button"
          :disabled="!access.canEdit || music.busy"
          :aria-label="`${t('Delete track')}: ${track.name}`"
          @click="music.remove(track.id)"
        >
          ×
        </button>
      </div>
    </div>
    <button
      class="import"
      type="button"
      :disabled="!access.canEdit || music.busy"
      @click="input?.click()"
    >
      {{ t(music.busy ? 'Importing music…' : 'Import music') }}
    </button>
    <input ref="input" class="file-input" type="file" @change="importTrack" />
    <p class="hint">{{ t('Browser-supported audio · up to 30 MB · 20 tracks') }}</p>
    <p v-if="music.notice" role="status" class="hint">{{ t(music.notice) }}</p>
  </div>
</template>
<style scoped lang="scss">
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
