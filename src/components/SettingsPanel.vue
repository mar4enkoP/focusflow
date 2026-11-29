<script setup lang="ts">
defineProps<{ themeLocked?: boolean }>()
import { t } from '@/i18n'
import ThemeSettings from './ThemeSettings.vue'
import DataSettings from './DataSettings.vue'
import { language, setLanguage, type Language } from '@/i18n'
import { nextTick, onBeforeUnmount, ref, useId } from 'vue'
import AppIcon from './AppIcon.vue'

const emit = defineEmits<{ preview: [active: boolean]; motion: [] }>()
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
      :class="{ 'preview-hidden': pendingLanguage }"
      :inert="!!pendingLanguage"
    >
      <aside :aria-label="t('Settings sections')">
        <button
          v-for="item in ['Appearance', 'Language', 'Data', 'Music', 'Notifications'] as const"
          :key="item"
          type="button"
          :aria-pressed="section === item"
          aria-controls="settings-content"
          @click="section = item"
        >
          <AppIcon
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
          {{ t(item === 'Data' ? 'Data & recovery' : item) }}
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
              v-for="locale in ['en', 'ru', 'de'] as const"
              :key="locale"
              type="button"
              :aria-pressed="language === locale"
              @click="requestLanguage(locale, $event)"
            >
              <span class="language-option-name" :lang="locale">{{ languageNames[locale] }}</span>
              <span class="language-option-mark" aria-hidden="true">
                <AppIcon :name="language === locale ? 'check' : 'arrow'" />
              </span>
            </button>
          </div>
          <div v-else class="coming-soon">
            <AppIcon :name="section === 'Music' ? 'music' : 'bell'" />
            <p>{{ t('In development') }}</p>
          </div>
        </section>
      </Transition>
    </div>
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
  gap: 8px;
  margin-top: 24px;
  button {
    height: auto;
    min-height: 48px;
    justify-content: space-between;
    padding: 12px 16px;
    border-radius: var(--control-radius);
    background: var(--glass-fill);
    border-color: var(--glass-edge);
    box-shadow: var(--glass-highlight);
    color: var(--muted);
    font-size: 13px;
    text-align: left;
    &:hover {
      background: var(--glass-hover);
      border-color: var(--form-glass-edge);
      color: var(--text);
    }
    &[aria-pressed='true'] {
      background: var(--form-glass-fill);
      border-color: var(--form-glass-edge);
      color: var(--text);
    }
  }
}
.language-option-name {
  min-width: 0;
  overflow-wrap: anywhere;
}
.language-option-mark {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  color: var(--muted);
  svg {
    width: 14px;
    height: 14px;
  }
}
.language-options button[aria-pressed='true'] .language-option-mark {
  color: var(--text);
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
  gap: 6px;
  button {
    justify-content: flex-start;
    gap: 9px;
    padding: 12px 10px;
    font-size: 12px;
    text-align: left;
    background: transparent;
    border-color: transparent;
    color: var(--muted);
    &[aria-pressed='true'] {
      color: var(--text);
      background: var(--glass-hover);
      border-color: var(--glass-edge);
    }
    svg {
      flex-shrink: 0;
    }
  }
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
