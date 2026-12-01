<script setup lang="ts">
import { ref, useId } from 'vue'
import { useMusicStore } from '@/stores/music'
import { t } from '@/i18n'
import AppIcon from './AppIcon.vue'
import NotificationPlayback from './NotificationPlayback.vue'
import MusicControls from './MusicControls.vue'
const music = useMusicStore()
const expanded = ref(false)
const playerId = useId()
const toggle = ref<HTMLButtonElement>()
function close() {
  expanded.value = false
  toggle.value?.focus()
}
</script>
<template>
  <div class="focus-control-bar" @keydown.esc.stop="close">
    <div class="bar-row">
      <slot />
      <NotificationPlayback />
      <button
        ref="toggle"
        class="music-toggle"
        type="button"
        :aria-label="t('Music player')"
        :aria-expanded="expanded"
        :aria-controls="playerId"
        @click="expanded = !expanded"
      >
        <AppIcon name="music" /><span
          v-if="music.playing"
          class="playing-dot"
          aria-hidden="true"
        ></span>
      </button>
    </div>
    <div
      :id="playerId"
      class="player-reveal"
      :class="{ expanded }"
      :inert="!expanded"
      :aria-hidden="!expanded"
    >
      <div class="player-clip">
        <div class="player-content">
          <div class="track-heading">
            <span>{{ music.selected.startsWith('music:') ? music.title : t(music.title) }}</span
            ><button type="button" :aria-label="t('Close music player')" @click="close">×</button>
          </div>
          <MusicControls />
          <p v-if="music.notice" role="status">{{ t(music.notice) }}</p>
        </div>
      </div>
    </div>
  </div>
</template>
<style scoped lang="scss">
.focus-control-bar {
  border: 1px solid var(--glass-edge);
  border-radius: 28px;
  background: var(--floating-glass-fill);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  box-shadow:
    var(--glass-highlight),
    0 8px 28px #0002;
}
.bar-row {
  display: flex;
  align-items: center;
  min-width: 0;
  padding: 3px 8px 3px 0;
  gap: 2px;
}
.music-toggle {
  position: relative;
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: transparent;
  border-color: transparent;
  svg {
    width: 19px;
    height: 19px;
  }
}
.playing-dot {
  position: absolute;
  bottom: 3px;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--text);
  box-shadow: 0 0 8px #fff8;
}
:deep(.focus-notification-control) {
  --notification-control-size: 40px;
  width: 40px;
  flex-basis: 40px;
}
:deep(.notification-bell) {
  background: transparent;
  box-shadow: none;
  border-color: transparent;
  backdrop-filter: none;
}
:deep(.stop-label) {
  display: none;
}
:deep(.stopping) {
  width: 40px !important;
}
.player-reveal {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows 520ms var(--motion-ease),
    opacity 380ms ease;
}
.player-reveal.expanded {
  grid-template-rows: 1fr;
  opacity: 1;
}
.player-clip {
  min-height: 0;
  overflow: hidden;
}
.player-content {
  padding: 4px 20px 20px;
}
.track-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
  font-size: 12px;
  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  button {
    background: transparent;
    border: 0;
  }
}
p {
  font-size: 11px;
  color: var(--muted);
}
@media (prefers-reduced-motion: reduce) {
  .player-reveal {
    transition: none;
  }
}
</style>
