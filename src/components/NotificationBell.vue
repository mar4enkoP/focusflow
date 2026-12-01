<script setup lang="ts">
import { t } from '@/i18n'
defineProps<{ muted: boolean; stopping?: boolean; disabled?: boolean }>()
defineEmits<{ click: [] }>()
</script>

<template>
  <button
    class="notification-bell"
    :class="{ muted, stopping }"
    type="button"
    :disabled="disabled"
    :aria-pressed="stopping ? undefined : muted"
    :aria-label="t(stopping ? 'Stop sound' : muted ? 'Unmute notifications' : 'Mute notifications')"
    :title="t(stopping ? 'Stop sound' : muted ? 'Unmute notifications' : 'Mute notifications')"
    @click="$emit('click')"
  >
    <span class="glyph" aria-hidden="true">
      <svg
        class="bell"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
        <path class="slash" d="M3 3l18 18" pathLength="1" />
      </svg>
      <svg class="stop-glyph" viewBox="0 0 24 24" fill="currentColor">
        <rect x="6" y="6" width="12" height="12" rx="2" />
      </svg>
    </span>
    <span class="stop-label" aria-hidden="true">{{ t('Stop') }}</span>
  </button>
</template>

<style scoped lang="scss">
.notification-bell {
  width: var(--notification-control-size, 52px);
  height: var(--notification-control-size, 52px);
  flex-shrink: 0;
  padding: 0;
  gap: 0;
  border-radius: 50%;
  border: 1px solid #ffffff18;
  background: linear-gradient(125deg, #ffffff0a, #ffffff02), var(--workspace-glass);
  color: var(--muted);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow:
    inset 0 1px 0 #ffffff12,
    0 8px 24px #00000018;
  transition:
    width 480ms var(--motion-ease),
    border-radius 480ms var(--motion-ease),
    box-shadow 360ms ease,
    color 360ms ease,
    border-color 360ms ease;
  &.muted {
    color: var(--text);
    border-color: var(--form-glass-edge);
    box-shadow:
      var(--glass-highlight),
      inset 0 0 18px #ffffff08,
      0 0 16px #ffffff07;
  }
  &.stopping {
    width: 100px;
    border-radius: 999px;
    color: var(--text);
    border-color: var(--form-glass-edge);
  }
}
.glyph {
  width: 20px;
  height: 20px;
  position: relative;
  flex-shrink: 0;
}
svg {
  position: absolute;
  inset: 0;
  width: 20px;
  height: 20px;
  transition:
    opacity 300ms ease,
    transform 420ms var(--motion-ease);
}
.slash {
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  transition: stroke-dashoffset 420ms var(--motion-ease);
}
.muted .slash {
  stroke-dashoffset: 0;
}
.stop-glyph {
  opacity: 0;
  transform: scale(0.7);
}
.stopping .stop-glyph {
  opacity: 1;
  transform: scale(1);
}
.stopping .bell {
  opacity: 0;
  transform: scale(0.7);
}
.stop-label {
  max-width: 0;
  opacity: 0;
  overflow: hidden;
  font-size: 11px;
  transition:
    max-width 480ms var(--motion-ease),
    opacity 320ms ease,
    margin 480ms var(--motion-ease);
}
.stopping .stop-label {
  max-width: 65px;
  opacity: 1;
  margin-left: 6px;
}
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    transition: none !important;
  }
}
</style>
