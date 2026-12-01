<script setup lang="ts">
import { useId } from 'vue'
import { useMusicStore } from '@/stores/music'
import { useWorkspaceAccessStore } from '@/stores/workspaceAccess'
import { t } from '@/i18n'
const music = useMusicStore()
const access = useWorkspaceAccessStore()
const volumeId = useId()
</script>
<template>
  <div class="music-controls">
    <div class="transport">
      <button
        type="button"
        :disabled="!access.canEdit"
        :aria-label="t('Previous track')"
        @click="music.step(-1)"
      >
        ‹
      </button>
      <button
        type="button"
        :disabled="!access.canEdit || !music.active"
        :aria-label="t(music.playing ? 'Pause music' : 'Play music')"
        @click="music.toggle()"
      >
        {{ music.playing ? 'Ⅱ' : '▷' }}
      </button>
      <button
        type="button"
        :disabled="!access.canEdit"
        :aria-label="t('Next track')"
        @click="music.step(1)"
      >
        ›
      </button>
      <button
        class="power"
        type="button"
        :disabled="!access.canEdit"
        :aria-pressed="music.enabled"
        @click="music.setEnabled(!music.enabled)"
      >
        {{ t(music.enabled ? 'Disable music' : 'Enable music') }}
      </button>
    </div>
    <div class="volume">
      <label :for="volumeId">{{ t('Volume') }}</label
      ><input
        :id="volumeId"
        type="range"
        min="0"
        max="100"
        :disabled="!access.canEdit"
        :value="Math.round(music.volume * 100)"
        @input="music.setVolume(Number(($event.target as HTMLInputElement).value) / 100)"
      />
    </div>
  </div>
</template>
<style scoped lang="scss">
.transport {
  display: flex;
  align-items: center;
  gap: 8px;
}
button {
  height: 34px;
  min-width: 34px;
  padding: 4px 10px;
  background: var(--glass-fill);
  border: 1px solid var(--glass-edge);
  border-radius: 10px;
}
.power {
  margin-left: auto;
  font-size: 11px;
}
.volume {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 12px;
  font-size: 11px;
  color: var(--muted);
}
input {
  flex: 1;
  min-width: 0;
  appearance: none;
  background: transparent;
  cursor: pointer;
  &::-webkit-slider-runnable-track {
    height: 3px;
    border-radius: 3px;
    background: #ffffff25;
  }
  &::-moz-range-track {
    height: 3px;
    border-radius: 3px;
    background: #ffffff25;
  }
  &::-webkit-slider-thumb {
    appearance: none;
    width: 14px;
    height: 14px;
    margin-top: -5.5px;
    border-radius: 50%;
    border: 1px solid #ffffff60;
    background: #c9bec1;
    box-shadow: 0 2px 8px #0003;
  }
  &::-moz-range-thumb {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 1px solid #ffffff60;
    background: #c9bec1;
  }
  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
  height: 24px;
}
</style>
