<script setup lang="ts">
import { useId, ref, watch, onBeforeUnmount } from 'vue'
import { useMusicStore } from '@/stores/music'
import { useWorkspaceAccessStore } from '@/stores/workspaceAccess'
import { t } from '@/i18n'
const props = defineProps<{ dock?: boolean; visible?: boolean }>()
const music = useMusicStore()
const access = useWorkspaceAccessStore()
const volumeId = useId()
const elapsed = ref(0)
const duration = ref(0)
let pulse: ReturnType<typeof setInterval> | undefined
function update() {
  const position = music.position()
  elapsed.value = position.elapsed
  duration.value = position.duration || music.currentTrack?.duration || 16
}
function clock(value: number) {
  const seconds = Math.max(0, Math.floor(value))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
watch(
  () => [props.visible, music.playing, music.selected],
  () => {
    clearInterval(pulse)
    if (props.dock && props.visible) {
      update()
      if (music.playing) pulse = setInterval(update, 250)
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => clearInterval(pulse))
</script>
<template>
  <div class="music-controls" :class="{ dock }">
    <div v-if="dock" class="timeline">
      <progress :value="elapsed" :max="duration || 1" :aria-label="t('Track progress')" />
      <div>
        <span>{{ clock(elapsed) }}</span
        ><span>−{{ clock(duration - elapsed) }}</span>
      </div>
    </div>
    <div class="transport">
      <button
        type="button"
        :disabled="!access.canEdit"
        :aria-pressed="music.shuffle"
        @click="music.toggleShuffle()"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3c5 0 7-12 12-12h3m-4-4 4 4-4 4"
          /></svg
        ><span class="sr-only">{{ t('Shuffle') }}</span>
      </button>
      <button
        type="button"
        :disabled="!access.canEdit"
        :aria-label="t('Previous track')"
        @click="music.step(-1)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v14M19 5l-10 7 10 7z" /></svg>
      </button>
      <button
        type="button"
        :disabled="!access.canEdit || !music.active"
        class="play-button"
        :aria-label="t(music.playing ? 'Pause music' : 'Play music')"
        @click="music.toggle()"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path v-if="music.playing" d="M8 5v14M16 5v14" />
          <path v-else d="m9 5 11 7-11 7z" />
        </svg>
      </button>
      <button
        type="button"
        :disabled="!access.canEdit"
        :aria-label="t('Next track')"
        @click="music.step(1)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 5v14M5 5l10 7-10 7z" /></svg>
      </button>
      <button
        type="button"
        :disabled="!access.canEdit"
        :aria-pressed="music.repeat"
        @click="music.toggleRepeat()"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3"
          /></svg
        ><span class="sr-only">{{ t('Repeat track') }}</span>
      </button>

      <button
        v-if="!dock"
        class="power"
        type="button"
        :disabled="!access.canEdit"
        :aria-pressed="music.enabled"
        @click="music.setEnabled(!music.enabled)"
      >
        <svg v-if="dock" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3v9M7 5a8 8 0 1 0 10 0" />
        </svg>
        <span :class="{ 'sr-only': dock }">{{
          t(music.enabled ? 'Disable music' : 'Enable music')
        }}</span>
      </button>
    </div>
    <div class="volume">
      <svg v-if="dock" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9h4l5-4v14l-5-4H4zM17 8a6 6 0 0 1 0 8" /></svg
      ><label :class="{ 'sr-only': dock }" :for="volumeId">{{ t('Volume') }}</label
      ><input
        :id="volumeId"
        type="range"
        min="0"
        max="100"
        :disabled="!access.canEdit"
        :value="Math.round(music.volume * 100)"
        @input="music.setVolume(Number(($event.target as HTMLInputElement).value) / 100)"
      /><output v-if="dock" :for="volumeId">{{ Math.round(music.volume * 100) }}%</output>
    </div>
  </div>
</template>
<style scoped lang="scss">
svg {
  display: block;
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.transport {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
button {
  display: grid;
  place-items: center;
  flex: 0 0 36px;
  width: 36px;
  min-width: 0;
  height: 36px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 12px;
  background: transparent;
  color: var(--muted);
  transition:
    color 200ms,
    background 200ms,
    box-shadow 200ms;
}
button:hover:not(:disabled) {
  color: var(--text);
  background: #ffffff0b;
}
button[aria-pressed='true'] {
  color: var(--text);
  background: #ffffff08;
  box-shadow: inset 0 -1px 0 #ffffff35;
}
.play-button {
  width: 46px;
  height: 46px;
  flex-basis: 46px;
  margin: 0 4px;
  border-radius: 16px;
  color: var(--text);
  border-color: #ffffff20;
  background: linear-gradient(145deg, #ffffff22, #ffffff08);
  box-shadow:
    inset 0 1px 0 #ffffff18,
    0 4px 14px #0002;
  svg {
    width: 21px;
    height: 21px;
  }
}
.power {
  width: auto;
  flex: auto;
  font-size: 10px;
  padding: 0 6px;
}
.timeline {
  margin: 2px 0 14px;
  div {
    display: flex;
    justify-content: space-between;
    margin-top: 7px;
    color: var(--muted);
    font-size: 10px;
    font-variant-numeric: tabular-nums;
  }
  progress {
    display: block;
    appearance: none;
    border: 0;
    width: 100%;
    height: 2px;
    border-radius: 2px;
    overflow: hidden;
    background: #ffffff18;
    &::-webkit-progress-bar {
      background: #ffffff18;
    }
    &::-webkit-progress-value {
      background: #ddd5d8;
    }
    &::-moz-progress-bar {
      background: #ddd5d8;
    }
  }
}
.volume {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 14px auto 0;
  color: var(--muted);
  font-size: 10px;
  svg {
    width: 15px;
    height: 15px;
    flex-shrink: 0;
    opacity: 0.7;
  }
}
.dock .volume {
  max-width: 240px;
  padding-top: 12px;
  border-top: 1px solid #ffffff08;
}
output {
  width: 28px;
  text-align: right;
  font-size: 9px;
  font-variant-numeric: tabular-nums;
}
input {
  flex: 1;
  min-width: 0;
  width: 100%;
  height: 28px;
  margin: 0;
  padding: 0;
  border: 0;
  box-shadow: none;
  appearance: none;
  background: transparent;
  cursor: pointer;
  &::-webkit-slider-runnable-track {
    height: 2px;
    border-radius: 2px;
    background: #ffffff30;
  }
  &::-moz-range-track {
    height: 2px;
    border-radius: 2px;
    background: #ffffff30;
  }
  &::-webkit-slider-thumb {
    appearance: none;
    width: 10px;
    height: 10px;
    margin-top: -4px;
    border: 1px solid #ffffff90;
    border-radius: 50%;
    background: #d5cdd0;
    box-shadow: 0 0 8px #ffffff18;
  }
  &::-moz-range-thumb {
    width: 10px;
    height: 10px;
    border: 1px solid #ffffff90;
    border-radius: 50%;
    background: #d5cdd0;
  }
  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
}
@media (prefers-reduced-motion: reduce) {
  button {
    transition: none;
  }
}
</style>
