<script setup lang="ts">
defineProps<{ themeLocked?: boolean }>()
import { t } from '@/i18n'
import ThemeSettings from './ThemeSettings.vue'
import DataSettings from './DataSettings.vue'
import MusicSettings from './MusicSettings.vue'
import NotificationSettings from './NotificationSettings.vue'
import { language, setLanguage, type Language } from '@/i18n'
import { nextTick, onBeforeUnmount, ref, useId, provide, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { settingsSurfaceKey } from './settingsSurface'
const surfaceTarget = ref<HTMLElement>()
const surfaceActive = ref(false)
provide(settingsSurfaceKey, { target: surfaceTarget, active: surfaceActive })

const emit = defineEmits<{ preview: [active: boolean]; motion: [] }>()
watch(surfaceActive, (active) => {
  emit('preview', active)
  emit('motion')
})
const languageNames = { en: 'English', ru: 'Русский', de: 'Deutsch' }
const pendingLanguage = ref<Language>()
const previewVisible = ref(false)
const confirming = ref(false)
const cancelButton = ref<HTMLButtonElement>()
const confirmButton = ref<HTMLButtonElement>()
const confirmationTitle = useId()
const confirmationCopy = ref({ title: '', cancel: '', confirm: '', from: '' })
let languageOpener: HTMLElement | undefined
async function requestLanguage(value: Language, event: MouseEvent) {
  if (value === language.value || pendingLanguage.value) return
  languageOpener = event.currentTarget as HTMLElement
  confirmationCopy.value = {
    title: t('Interface language'),
    cancel: t('Back'),
    confirm: t('Apply language'),
    from: languageNames[language.value],
  }
  emit('motion')
  emit('preview', true)
  pendingLanguage.value = value
  previewVisible.value = true
  await nextTick()
  cancelButton.value?.focus()
}
function cancelLanguage() {
  if (!confirming.value && previewVisible.value) {
    emit('motion')
    previewVisible.value = false
  }
}
async function confirmLanguage() {
  if (!pendingLanguage.value || confirming.value) return
  emit('motion')
  confirming.value = true
  setLanguage(pendingLanguage.value)
  await nextTick()
  previewVisible.value = false
}
function finishConfirmation() {
  emit('preview', false)
  pendingLanguage.value = undefined
  confirming.value = false
  void nextTick(() => languageOpener?.focus())
}
onBeforeUnmount(() => emit('preview', false))

function trapFocus(event: KeyboardEvent) {
  if (event.key !== 'Tab') return
  event.preventDefault()
  if (document.activeElement === cancelButton.value) confirmButton.value?.focus()
  else cancelButton.value?.focus()
}

const section = defineModel<'Appearance' | 'Data' | 'Language' | 'Music' | 'Notifications'>(
  'section',
  { required: true },
)
</script>

<template>
  <div class="settings-shell">
    <div
      class="settings-layout"
      :class="{ 'preview-hidden': pendingLanguage || surfaceActive }"
      :inert="!!pendingLanguage || surfaceActive"
    >
      <aside :aria-label="t('Settings sections')">
        <button
          v-for="item in ['Language', 'Appearance', 'Data', 'Music', 'Notifications'] as const"
          :key="item"
          type="button"
          :aria-pressed="section === item"
          aria-controls="settings-content"
          @click="section = item"
        >
          <AppIcon
            class="section-icon"
            :name="
              {
                Appearance: 'layers',
                Language: 'language',
                Data: 'database',
                Music: 'music',
                Notifications: 'bell',
              }[item]
            "
          />
          <span class="section-label">{{ t(item === 'Data' ? 'Data & recovery' : item) }}</span>
          <AppIcon v-if="item === 'Appearance' && themeLocked" name="lock" class="section-lock" />
        </button>
      </aside>
      <Transition name="settings-section" mode="out-in">
        <section id="settings-content" :key="section" aria-labelledby="settings-section-title">
          <h3 id="settings-section-title">
            {{
              t(
                {
                  Appearance: 'Themes',
                  Language: 'Language',
                  Data: 'Data & recovery',
                  Music: 'Music',
                  Notifications: 'Notifications',
                }[section],
              )
            }}
          </h3>
          <template v-if="section === 'Appearance'">
            <ThemeSettings :theme-locked="themeLocked" />
          </template>
          <DataSettings v-else-if="section === 'Data'" />
          <div v-else-if="section === 'Language'" class="language-options">
            <button
              v-for="locale in ['en', 'de', 'ru'] as const"
              :key="locale"
              type="button"
              :aria-pressed="language === locale"
              @click="requestLanguage(locale, $event)"
            >
              <span class="language-option-code" aria-hidden="true">{{
                locale.toUpperCase()
              }}</span>
              <span class="language-option-name" :lang="locale">{{ languageNames[locale] }}</span>
              <span class="language-option-mark" aria-hidden="true">
                <AppIcon :name="language === locale ? 'check' : 'arrow'" />
              </span>
            </button>
          </div>
          <MusicSettings v-else-if="section === 'Music'" />
          <NotificationSettings v-else-if="section === 'Notifications'" />
          <div v-else class="coming-soon">
            <AppIcon :name="section === 'Music' ? 'music' : 'bell'" />
            <p>{{ t('In development') }}</p>
          </div>
        </section>
      </Transition>
    </div>
    <div ref="surfaceTarget" class="surface-target"></div>
    <Transition name="language-preview" @after-leave="finishConfirmation">
      <div
        v-if="previewVisible"
        class="language-preview"
        role="dialog"
        :aria-labelledby="confirmationTitle"
        @keydown.esc.prevent.stop="cancelLanguage"
        @keydown.tab.stop="trapFocus"
      >
        <div class="preview-content">
          <div class="preview-eyebrow">
            <AppIcon name="language" />
            <span :id="confirmationTitle">{{ confirmationCopy.title }}</span>
          </div>
          <div class="preview-language">
            <div class="preview-origin">
              <span>{{ confirmationCopy.from }}</span>
              <AppIcon name="arrow" />
            </div>
            <p class="preview-target" :lang="pendingLanguage">
              {{ languageNames[pendingLanguage!] }}
            </p>
          </div>
          <div class="confirmation-actions">
            <button ref="cancelButton" class="preview-back" type="button" @click="cancelLanguage">
              <AppIcon name="arrow" />{{ confirmationCopy.cancel }}
            </button>
            <button
              ref="confirmButton"
              class="preview-apply"
              type="button"
              @click="confirmLanguage"
            >
              {{ confirmationCopy.confirm }}<AppIcon name="check" />
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped lang="scss">
// A replacement for the panel's contents, using its existing glass surface.
// The original controls stay mounted and retain their geometry and state.
.settings-shell {
  position: static;
}
.settings-layout.preview-hidden {
  visibility: hidden;
  opacity: 0;
  pointer-events: none;
}
.language-preview {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: grid;
  align-items: center;
  justify-items: center;
  padding: clamp(24px, 6vw, 56px);
  overflow-y: auto;
  color: var(--text);
}
.preview-content {
  width: min(100%, 420px);
  min-width: 0;
}
.preview-eyebrow {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--muted);
  font-size: 12px;
  letter-spacing: 0.02em;
  svg {
    width: 16px;
    height: 16px;
  }
}
.preview-language {
  padding: 40px 0 42px;
}
.preview-origin {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--muted);
  font-size: 14px;
  svg {
    width: 18px;
    height: 18px;
    opacity: 0.6;
  }
}
p.preview-target {
  margin: 10px 0 0;
  color: var(--text);
  font-size: clamp(36px, 7vw, 54px);
  font-weight: 300;
  line-height: 1.15;
  letter-spacing: -0.045em;
  overflow-wrap: anywhere;
}
.confirmation-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  padding-top: 22px;
  border-top: 1px solid var(--border);
  button {
    min-height: 38px;
    height: auto;
    gap: 10px;
    font-size: 12px;
    white-space: normal;
    svg {
      width: 15px;
      height: 15px;
      flex-shrink: 0;
    }
  }
}
button.preview-back {
  padding: 10px 16px;
  border-radius: var(--control-radius);
  border-color: var(--glass-edge);
  background: transparent;
  color: var(--muted);
  svg {
    transform: rotate(180deg);
  }
  &:hover {
    background: var(--glass-hover);
    border-color: var(--border);
    color: var(--text);
  }
}
button.preview-apply {
  padding: 10px 16px;
  border: 1px solid var(--form-glass-edge);
  border-radius: var(--control-radius);
  background: var(--form-glass-fill);
  box-shadow: var(--form-glass-highlight);
  color: var(--text);
  &:hover {
    background: var(--form-glass-hover);
    border-color: var(--border);
  }
}
.language-preview-enter-active {
  transition:
    opacity 240ms ease,
    transform 320ms var(--motion-ease);
}
.language-preview-leave-active {
  transition:
    opacity 160ms ease,
    transform 200ms var(--motion-ease);
}
.language-preview-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
.language-preview-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
@media (max-height: 650px) {
  .language-preview {
    align-items: start;
    padding-block: 20px;
  }
  .preview-language {
    padding-block: 20px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .language-preview-enter-active,
  .language-preview-leave-active {
    transition: none;
  }
}

.section-lock {
  width: 12px;
  height: 12px;
  margin-left: auto;
  color: var(--muted);
}
.language-options {
  display: grid;
  margin-top: 20px;
  gap: 8px;

  button {
    position: relative;
    isolation: isolate;
    display: grid;
    grid-template-columns: 26px minmax(0, 1fr) 22px;
    align-items: center;
    gap: 12px;
    width: 100%;
    height: 54px;
    padding: 0 14px;
    border: 1px solid var(--glass-edge);
    border-radius: 10px;
    background: linear-gradient(120deg, #ffffff04, #ffffff01);
    box-shadow:
      var(--glass-highlight),
      0 4px 12px #00000008;
    color: var(--muted);
    text-align: left;
    transition:
      color 200ms ease,
      border-color 240ms ease;

    // The highlight belongs to the row; typography and layout stay still.
    &::before {
      content: '';
      position: absolute;
      inset: 0;
      z-index: -1;
      border-radius: inherit;
      background:
        radial-gradient(ellipse at 0 50%, rgb(var(--ambient-warm) / 7%), transparent 75%),
        linear-gradient(110deg, #ffffff07, #ffffff02);
      opacity: 0;
      transition: opacity 260ms ease;
    }
    &:hover,
    &:focus-visible {
      color: var(--text);
      background: linear-gradient(120deg, #ffffff04, #ffffff01);
      border-color: var(--form-glass-edge);
      &::before {
        opacity: 0.65;
      }
      .language-option-mark {
        opacity: 1;
        transform: translateX(2px);
      }
    }
    &:focus-visible {
      outline-offset: -3px;
    }
    &[aria-pressed='true'] {
      color: var(--text);
      border-color: #ffffff0c;
      &::before {
        opacity: 1;
      }
      .language-option-code {
        color: #ded7ce;
      }
      .language-option-mark {
        opacity: 1;
        transform: none;
        background: #ffffff09;
        border-color: #ffffff16;
        color: var(--text);
      }
    }
  }
}
.language-option-code {
  color: #8f8b94;
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.14em;
  font-variant-numeric: tabular-nums;
  transition: color 200ms ease;
}
.language-option-name {
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 14px;
  font-weight: 400;
  line-height: 1.3;
  letter-spacing: -0.15px;
}
.language-option-mark {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border: 1px solid transparent;
  border-radius: 50%;
  color: var(--muted);
  opacity: 0.45;
  transition:
    opacity 200ms ease,
    transform 240ms var(--motion-ease),
    background 200ms ease;
  svg {
    width: 13px;
    height: 13px;
  }
}
@media (max-width: 560px) {
  .language-options button {
    height: 52px;
    padding-inline: 14px;
    gap: 12px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .language-options button,
  .language-options button::before,
  .language-option-code,
  .language-option-mark {
    transition: none;
  }
}

.coming-soon {
  display: flex;
  gap: 12px;
  align-items: center;
  color: var(--muted);
  margin-top: 28px;
  p {
    margin: 0;
  }
}
.settings-layout {
  transition: opacity 180ms ease;
  display: grid;
  grid-template-columns: 176px minmax(0, 1fr);
  gap: 28px;
  margin-top: 12px;
  align-items: start;
  align-content: start;
}
aside {
  display: flex;
  flex-direction: column;
  gap: 5px;

  button {
    height: auto;
    min-height: 42px;
    min-width: 0;
    max-width: 100%;
    justify-content: flex-start;
    align-items: flex-start;
    gap: 10px;
    padding: 11px 10px;
    border-radius: 10px;
    font-size: 12px;
    line-height: 18px;
    text-align: left;
    background: transparent;
    border-color: transparent;
    color: var(--muted);
    transition:
      background 180ms ease,
      border-color 180ms ease,
      color 180ms ease;

    &:hover {
      color: var(--text);
      background: var(--glass-fill);
      border-color: var(--glass-edge);
    }
    &[aria-pressed='true'] {
      color: var(--text);
      background: var(--glass-hover);
      border-color: var(--glass-edge);
      box-shadow: var(--glass-highlight);
    }
  }
}
.section-icon {
  flex: 0 0 16px;
  width: 16px;
  height: 16px;
  margin-top: 1px;
}
.section-label {
  min-width: 0;
  white-space: normal;
  overflow-wrap: anywhere;
  hyphens: auto;
}
.section-lock {
  flex-shrink: 0;
  align-self: center;
}

section {
  align-self: start;
  display: block;
  min-width: 0;
}
h3 {
  margin: 0 0 10px;
  font-size: 19px;
  font-weight: 400;
  letter-spacing: -0.4px;
}
h4 {
  margin: 0 0 10px;
  font-size: 13px;
  font-weight: 500;
}
p {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.7;
  margin: 0 0 20px;
}
.recovery-card {
  margin-top: 28px;
  padding-top: 20px;
  border-top: 1px solid var(--glass-edge);
}
.settings-section-enter-active,
.settings-section-leave-active {
  transition:
    opacity 220ms ease,
    transform 220ms var(--motion-ease);
}
.settings-section-enter-from,
.settings-section-leave-to {
  opacity: 0;
  transform: translateY(5px);
}
@media (max-width: 560px) {
  .settings-layout {
    grid-template-columns: 1fr;
    gap: 18px;
    margin-top: 20px;
  }
  aside {
    flex-direction: row;
    flex-wrap: wrap;
  }
}
@media (prefers-reduced-motion: reduce) {
  .settings-layout,
  .settings-section-enter-active,
  .settings-section-leave-active {
    transition: none;
  }
}
</style>
