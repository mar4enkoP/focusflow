<script setup lang="ts">
defineProps<{ themeLocked?: boolean }>()
import AppIcon from './AppIcon.vue'
import ThemeLightPreview from './ThemeLightPreview.vue'
import { t } from '@/i18n'
import { themeMotionStyle } from '@/visuals/themeTransition'
import { useId } from 'vue'
import { useAppearanceStore } from '@/stores/appearance'
const id = useId()
const appearance = useAppearanceStore()
</script>

<template>
  <div class="theme-choice" :style="themeMotionStyle">
    <div v-if="themeLocked" class="theme-lock" :aria-label="t('Themes locked')">
      <span class="lock-message"><AppIcon name="lock" />{{ t('Themes locked') }}</span>
    </div>
    <fieldset
      class="theme-options"
      :disabled="themeLocked"
      :aria-describedby="themeLocked ? id + '-lock' : undefined"
    >
      <legend class="sr-only">{{ t('Lighting') }}</legend>
      <label v-for="option in ['2', '1'] as const" :key="option" class="theme-option">
        <input
          type="radio"
          name="light-theme"
          :value="option"
          :aria-label="t(option === '2' ? 'Classic' : 'Horizon')"
          :checked="appearance.theme === option"
          @change="appearance.selectTheme(option)"
        />
        <span class="theme-card">
          <span class="theme-preview">
            <ThemeLightPreview :theme="option" :selected="appearance.theme === option" />
          </span>
          <span class="theme-label">
            <span class="theme-name" :title="t(option === '2' ? 'Classic' : 'Horizon')">
              {{ t(option === '2' ? 'Classic' : 'Horizon') }}
            </span>
            <span class="selection" aria-hidden="true">
              <Transition name="theme-status">
                <svg
                  v-if="appearance.theme === option && appearance.applying"
                  key="applying"
                  class="selection-spinner"
                  viewBox="0 0 20 20"
                  fill="none"
                >
                  <circle cx="10" cy="10" r="7" class="spinner-track" />
                  <path d="M10 3a7 7 0 0 1 7 7" />
                </svg>
                <span
                  v-else-if="appearance.theme === option"
                  key="applied"
                  class="selection-text"
                  >{{ t('Applied') }}</span
                >
              </Transition>
            </span>
          </span>
        </span>
      </label>
    </fieldset>
  </div>
  <p v-if="themeLocked" :id="id + '-lock'" class="theme-hint" role="status">
    {{ t('Finish creating your first task to unlock themes.') }}
  </p>
  <p v-else class="theme-hint" role="status">
    {{ t(appearance.applying ? 'Applying your light…' : 'Your theme is saved on this device.') }}
  </p>
  <p v-if="appearance.notice" class="theme-notice" role="status">{{ t(appearance.notice) }}</p>
</template>

<style scoped lang="scss">
.theme-choice {
  position: relative;
  margin-top: 20px;
  isolation: isolate;
  container-type: inline-size;
}
.theme-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  min-width: 0;
  padding: 0;
  margin: 0;
  border: 0;
}
.theme-option {
  position: relative;
  min-width: 0;
  cursor: pointer;
}
input {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}
.theme-card {
  position: relative;
  display: block;
  height: 180px;
  overflow: hidden;
  border: 1px solid var(--glass-edge);
  border-radius: 12px;
  background: var(--glass-fill);
  box-shadow: var(--glass-highlight);
  transition:
    border-color var(--theme-fade-out) ease,
    box-shadow var(--theme-fade-out) ease;
}
.theme-preview {
  position: absolute;
  inset: -26px 0 0;
  display: block;
  pointer-events: none;
}
.theme-label {
  position: absolute;
  inset: auto 0 0;
  height: 48px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 82px;
  align-items: center;
  gap: 12px;
  // Balance the content against the transparent upper edge of the glass fade.
  padding: 16px 12px 8px;
  isolation: isolate;
  // An edge-to-edge optical fade, not a second bordered card.
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    background: var(--form-glass-fill);
    -webkit-backdrop-filter: blur(14px) saturate(110%);
    backdrop-filter: blur(14px) saturate(110%);
    mask-image: linear-gradient(transparent, #000 10px);
  }
}
.theme-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  line-height: 16px;
  color: var(--text);
}
.selection {
  display: grid;
  align-items: center;
  justify-items: center;
  min-width: 0;
  height: 24px;
  margin-right: 4px;
  color: var(--muted);
  pointer-events: none;
}
.selection > * {
  grid-area: 1 / 1;
}
.selection-text {
  font-size: 10px;
  font-weight: 400;
  line-height: 14px;
  text-align: center;
}
.theme-status-enter-active,
.theme-status-leave-active {
  transition: opacity 160ms ease;
}
.theme-status-enter-from,
.theme-status-leave-to {
  opacity: 0;
}
.selection-spinner {
  width: 20px;
  height: 20px;
  color: var(--text);
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  animation: selection-spin 850ms linear infinite;
}
.spinner-track {
  opacity: 0.18;
}
@keyframes selection-spin {
  to {
    transform: rotate(360deg);
  }
}
input:checked + .theme-card {
  border-color: #ffffff26;
  box-shadow:
    inset 0 0 20px #ffffff09,
    inset 0 1px 0 #ffffff14,
    0 0 18px #ffffff14;
  transition-duration: var(--theme-reveal);
  transition-delay: var(--theme-fade-out);
}
.theme-option:hover input:not(:disabled):not(:checked) + .theme-card {
  border-color: #ffffff24;
}
input:focus-visible + .theme-card {
  outline: 2px solid var(--focus-ring);
  outline-offset: 3px;
}
.theme-lock {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  place-items: center;
  padding: 16px;
  border: 1px solid var(--glass-edge);
  border-radius: 12px;
  background: rgb(18 16 20 / 22%);
  -webkit-backdrop-filter: blur(5px);
  backdrop-filter: blur(5px);
  box-shadow: var(--glass-highlight);
  cursor: not-allowed;
}
.lock-message {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--muted);
  svg {
    width: 15px;
    height: 15px;
    flex-shrink: 0;
  }
}
.theme-options:disabled {
  .theme-card {
    opacity: 0.5;
  }
  input,
  .theme-option {
    cursor: not-allowed;
  }
}
.theme-hint,
.theme-notice {
  color: var(--muted);
  font-size: 11px;
  line-height: 1.6;
  margin: 16px 0 0;
}
.theme-hint {
  min-height: 3.2em;
}
@container (max-width: 360px) {
  .theme-card {
    height: 216px;
  }
  .theme-label {
    height: 68px;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 16px 24px;
    gap: 4px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .selection-spinner {
    animation: none;
  }
  .theme-card,
  .theme-status-enter-active,
  .theme-status-leave-active {
    transition: none;
  }
}
</style>
