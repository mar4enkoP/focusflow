<script setup lang="ts">
import { ref, useId } from 'vue'
import { useMusicStore } from '@/stores/music'
import { useAppearanceStore } from '@/stores/appearance'
import { t } from '@/i18n'
import AppIcon from './AppIcon.vue'
import NotificationPlayback from './NotificationPlayback.vue'
import MusicArtwork from './MusicArtwork.vue'
import MusicControls from './MusicControls.vue'
const music = useMusicStore()
const appearance = useAppearanceStore()
const expanded = ref(false)
const playerId = useId()
const toggle = ref<HTMLButtonElement>()
function close() {
  expanded.value = false
  toggle.value?.focus()
}
</script>
<template>
  <div
    class="focus-control-bar"
    :class="{ expanded, classic: appearance.theme === '2' }"
    @keydown.esc.stop="close"
  >
    <div class="bar-row">
      <slot />
      <NotificationPlayback />
      <button
        ref="toggle"
        class="music-toggle"
        type="button"
        :aria-label="t(expanded ? 'Close music player' : 'Music player')"
        :aria-expanded="expanded"
        :aria-controls="playerId"
        @click="expanded = !expanded"
      >
        <span class="toggle-glyph" aria-hidden="true"
          ><AppIcon class="music-glyph" name="music" /><svg
            class="close-glyph"
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              d="m7 7 10 10M17 7 7 17"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            /></svg></span
        ><span v-if="music.playing && !expanded" class="playing-dot" aria-hidden="true"></span>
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
            <div class="track-art" aria-hidden="true">
              <MusicArtwork
                v-if="music.currentTrack?.artwork"
                :artwork="music.currentTrack.artwork"
              />
              <svg v-else class="default-cover" viewBox="0 0 80 80" fill="none">
                <rect width="80" height="80" rx="16" fill="currentColor" opacity=".04" />
                <circle cx="40" cy="40" r="29" stroke="currentColor" opacity=".12" />
                <circle cx="40" cy="40" r="23" stroke="currentColor" opacity=".2" />
                <circle cx="40" cy="40" r="17" stroke="currentColor" opacity=".12" />
                <circle cx="40" cy="40" r="7" fill="currentColor" opacity=".65" />
                <path
                  d="M16 24c8-11 20-16 32-13"
                  stroke="currentColor"
                  opacity=".4"
                  stroke-linecap="round"
                />
              </svg>
            </div>
            <div class="track-copy">
              <span>{{ music.selected.startsWith('music:') ? music.title : t(music.title) }}</span
              ><small v-if="music.currentTrack?.artist">{{ music.currentTrack.artist }}</small>
            </div>
          </div>
          <MusicControls dock :visible="expanded" />
          <p v-if="music.notice" role="status">{{ t(music.notice) }}</p>
        </div>
      </div>
    </div>
  </div>
</template>
<style scoped lang="scss">
.focus-control-bar {
  --dock-ease: cubic-bezier(0.22, 1, 0.36, 1);
  transition:
    opacity var(--screen-leave) ease,
    width 680ms var(--dock-ease),
    border-radius 680ms var(--dock-ease),
    box-shadow 680ms ease;
  &.expanded {
    --focus-dock-width: 536px;
    border-radius: 26px;
    box-shadow:
      inset 0 1px 0 #ffffff1c,
      inset 0 -1px 0 #ffffff06,
      0 16px 42px #00000030;
  }
  border: 1px solid var(--form-glass-edge);
  border-radius: 28px;
  background: var(--form-glass-fill);
  // Classic's bright lamp needs a neutral scrim behind the entire text surface.
  // Keep the shared glass highlights and translucency; Horizon retains its fill.
  &.classic {
    background: linear-gradient(rgb(12 12 16 / 48%), rgb(12 12 16 / 56%)), var(--form-glass-fill);
  }
  backdrop-filter: blur(30px) saturate(125%);
  -webkit-backdrop-filter: blur(30px) saturate(125%);
  box-shadow:
    inset 0 1px 0 #ffffff14,
    inset 0 -1px 0 #ffffff04,
    0 12px 36px #00000024;
}
.bar-row {
  display: flex;
  align-items: center;
  min-width: 0;
  padding: 3px 8px 3px 0;
  gap: 6px;
}
.music-toggle {
  position: relative;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  padding: 0;
  gap: 0;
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
.toggle-glyph {
  position: relative;
  display: block;
  flex: none;
  width: 19px;
  height: 19px;
}
.toggle-glyph svg {
  position: absolute;
  inset: 0;
  display: block;
  margin: 0;
  transform-origin: center;
  transition:
    opacity 240ms ease,
    transform 440ms var(--dock-ease);
}
.close-glyph {
  opacity: 0;
  transform: rotate(-90deg) scale(0.7);
}
.expanded .music-glyph {
  opacity: 0;
  transform: rotate(45deg) scale(0.7);
}
.expanded .close-glyph {
  opacity: 1;
  transform: rotate(0) scale(1);
}
.playing-dot {
  position: absolute;
  bottom: 4px;
  left: calc(50% - 1.5px);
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
  padding: 0;
  display: grid;
  place-items: center;
  gap: 0;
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
    grid-template-rows 680ms var(--dock-ease),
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
  padding: 10px 24px 24px;
  opacity: 0;
  transform: translateY(5px);
  transition:
    opacity 240ms ease,
    transform 500ms var(--dock-ease);
}
.expanded .player-content {
  opacity: 1;
  transform: translateY(0);
  transition-delay: 90ms;
}
.track-art .default-cover {
  width: 100%;
  height: 100%;
}
.track-art {
  width: 76px;
  height: 76px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 14px;
  border: 1px solid #ffffff16;
  background: radial-gradient(ellipse at 30% 20%, #ffffff12, transparent 75%), #ffffff03;
  box-shadow: inset 0 1px 0 #ffffff0b;
  color: var(--text);
  svg {
    width: 34px;
    height: 34px;
    opacity: 0.8;
  }
}
.track-copy {
  min-width: 0;
  display: grid;
  gap: 5px;
  small {
    color: var(--muted);
    font-size: 11px;
  }
}
.track-heading {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 14px;
  margin-bottom: 18px;
  font-size: 16px;
  letter-spacing: 0.01em;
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
  .focus-control-bar,
  *,
  *::before {
    transition: none !important;
  }
}
</style>
