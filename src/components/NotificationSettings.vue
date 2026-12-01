<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, watch } from 'vue'
import AudioFragmentEditor from './AudioFragmentEditor.vue'
import NotificationBell from './NotificationBell.vue'
import { t } from '@/i18n'
import { builtInSounds } from '@/audio/soundLibrary'
import { useNotificationsStore } from '@/stores/notifications'
import { useWorkspaceAccessStore } from '@/stores/workspaceAccess'
const notifications = useNotificationsStore()
const access = useWorkspaceAccessStore()
const input = ref<HTMLInputElement>()
const importControl = ref<HTMLButtonElement>()
const editing = shallowRef<File>()
const editRevision = ref(0)
watch(
  () => notifications.mode,
  () => {
    editing.value = undefined
  },
)
const volumeId = useId()
const modes = [
  { id: 'chime', label: 'Chime' },
  { id: 'alarm', label: 'Alarm' },
] as const
const selected = computed(() => notifications.settings[notifications.audibleMode])
const sounds = computed(() => [
  ...builtInSounds[notifications.audibleMode].map((id) => ({ id, name: t(id), custom: false })),
  ...notifications.files.map((file) => ({ id: file.id, name: file.name, custom: true })),
])
onBeforeUnmount(notifications.cancelPreview)
async function closeEditor() {
  notifications.cancelPreview()
  editing.value = undefined
  await nextTick()
  importControl.value?.focus()
}
function importAudio(event: Event) {
  const element = event.target as HTMLInputElement
  const file = element.files?.[0]
  if (file) {
    notifications.cancelPreview()
    editRevision.value += 1
    editing.value = file
  }
  element.value = ''
}
</script>

<template>
  <div class="notification-settings">
    <div class="mode-toolbar" :class="{ muted: notifications.mode === 'silent' }">
      <div
        class="modes"
        :class="{ alarm: notifications.audibleMode === 'alarm' }"
        role="group"
        :aria-label="t('Notification sound')"
      >
        <button
          v-for="item in modes"
          :key="item.id"
          type="button"
          :disabled="!access.canEdit"
          :aria-pressed="notifications.mode === item.id"
          @click="notifications.selectMode(item.id)"
        >
          {{ t(item.label) }}
        </button>
      </div>
      <NotificationBell
        :muted="notifications.mode === 'silent'"
        :disabled="!access.canEdit"
        @click="notifications.toggleMute"
      />
    </div>
    <fieldset
      class="sound-options"
      :disabled="!access.canEdit || notifications.mode === 'silent'"
      :class="{ muted: notifications.mode === 'silent' }"
    >
      <legend class="sr-only">{{ t('Sounds') }}</legend>
      <Transition name="sound-content" mode="out-in">
        <div :key="notifications.audibleMode" class="sound-content">
          <div class="sound-list" role="group" :aria-label="t('Sounds')">
            <div
              v-for="sound in sounds"
              :key="sound.id"
              class="sound-row"
              :class="{ selected: selected === sound.id }"
            >
              <button
                class="sound-name"
                type="button"
                :disabled="!access.canEdit"
                :aria-pressed="selected === sound.id"
                @click="notifications.selectSound(sound.id)"
              >
                <span class="selection-dot" aria-hidden="true"></span><span>{{ sound.name }}</span>
              </button>
              <button
                class="listen"
                type="button"
                :disabled="!access.canEdit"
                :aria-label="`${t(notifications.previewing === sound.id ? 'Stop sound' : 'Preview sound')}: ${sound.name}`"
                @click="notifications.preview(sound.id)"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    v-if="notifications.previewing === sound.id"
                    d="M7 6h3v12H7zM14 6h3v12h-3z"
                  />
                  <path v-else d="M9 5.5v13l10-6.5z" />
                </svg>
              </button>
              <button
                v-if="sound.custom"
                class="listen"
                type="button"
                :disabled="!access.canEdit || notifications.busy"
                :aria-label="`${t('Delete sound')}: ${sound.name}`"
                @click="notifications.removeFile(sound.id)"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    d="m8 8 8 8M16 8l-8 8"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                </svg>
              </button>
            </div>
          </div>
          <div class="import-region">
            <div
              class="import-prompt"
              :class="{ collapsed: editing }"
              :inert="!!editing"
              :aria-hidden="editing ? true : undefined"
            >
              <div class="import-prompt-inner">
                <div class="sound-tools">
                  <button
                    ref="importControl"
                    class="import"
                    type="button"
                    :disabled="!access.canEdit || notifications.busy"
                    @click="input?.click()"
                  >
                    {{ t(notifications.busy ? 'Saving sound…' : 'Import sound') }}
                  </button>
                  <span class="format-hint">{{ t('Browser-supported audio · up to 10 MB') }}</span>
                </div>
              </div>
            </div>
            <Transition
              name="fragment-reveal"
              @after-enter="(element) => element.querySelector('button')?.focus()"
              @before-leave="(element) => element.setAttribute('inert', '')"
            >
              <div v-if="editing" class="fragment-reveal">
                <div class="fragment-reveal-inner">
                  <AudioFragmentEditor
                    :key="editRevision"
                    class="inline-editor"
                    :file="editing"
                    @close="closeEditor"
                  />
                </div>
              </div>
            </Transition>
            <input ref="input" class="file-input" type="file" @change="importAudio" />
          </div>
          <div class="volume">
            <label :for="volumeId">{{ t('Volume') }}</label>
            <input
              :id="volumeId"
              type="range"
              min="0"
              max="100"
              step="1"
              :disabled="!access.canEdit"
              :value="Math.round(notifications.settings.volume * 100)"
              @input="
                notifications.setVolume(Number(($event.target as HTMLInputElement).value) / 100)
              "
            />
            <output :for="volumeId">{{ Math.round(notifications.settings.volume * 100) }}%</output>
          </div>
          <p class="hint">
            {{
              t(
                notifications.audibleMode === 'chime'
                  ? 'Sounds stop after 5 seconds.'
                  : 'Alarms stop automatically within 30 seconds.',
              )
            }}
          </p>
        </div>
      </Transition>
    </fieldset>
    <p v-if="!access.canEdit" class="hint">
      {{ t('Sound settings are available in the active tab.') }}
    </p>
    <p v-if="notifications.storageNotice" class="hint" role="status">
      {{ t(notifications.storageNotice) }}
    </p>
    <div v-if="notifications.notice" role="status">
      <p class="hint">{{ t(notifications.notice) }}</p>
      <button
        v-if="access.canEdit && notifications.mode !== 'silent'"
        type="button"
        @click="notifications.enableSound"
      >
        {{ t('Enable sound') }}
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.notification-settings {
  margin-top: 20px;
  min-width: 0;
}
button {
  border-radius: 9px;
}
.mode-toolbar {
  display: flex;
  align-items: center;
  gap: 14px;
}
.modes {
  position: relative;
  isolation: isolate;
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  padding: 4px;
  border-radius: 999px;
  background: linear-gradient(120deg, #ffffff06, #ffffff02);
  box-shadow: inset 0 1px 0 #ffffff05;
  &::before {
    content: '';
    position: absolute;
    z-index: -1;
    top: 4px;
    bottom: 4px;
    left: 4px;
    width: calc(50% - 4px);
    border-radius: inherit;
    background: linear-gradient(130deg, #ffffff14, #ffffff05);
    border: 1px solid #ffffff20;
    box-shadow:
      inset 0 1px 0 #ffffff18,
      0 4px 14px #00000014;
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    transition:
      transform 560ms var(--motion-ease),
      opacity 360ms;
  }
  &.alarm::before {
    transform: translateX(100%);
  }
  button {
    padding: 0 8px;
    min-width: 0;
    height: 44px;
    border: 0;
    border-radius: 999px;
    background: transparent;
    font-size: 13px;
    font-weight: 400;
    color: var(--muted);
    transition:
      color 360ms ease,
      opacity 360ms ease;
  }
  button:hover:not(:disabled) {
    background: transparent;
    color: var(--text);
  }
  button[aria-pressed='true'] {
    color: var(--text);
  }
}
.mode-toolbar.muted .modes::before {
  opacity: 0;
}
.mode-toolbar.muted .modes button {
  opacity: 0.5;
}
.sound-options {
  padding: 0;
  margin: 0;
  border: 0;
  min-width: 0;
  min-height: 350px;
  transition: opacity 360ms ease;
}
.sound-options.muted {
  opacity: 0.35;
}
.sound-options.muted button:disabled {
  opacity: 1;
}
.sound-content-enter-active {
  transition:
    opacity 380ms ease,
    transform 460ms var(--motion-ease);
}
.sound-content-leave-active {
  transition:
    opacity 200ms ease,
    transform 240ms var(--motion-ease);
}
.sound-content-enter-from {
  opacity: 0;
  transform: translateY(5px);
}
.sound-content-leave-to {
  opacity: 0;
  transform: translateY(-2px);
}
.sound-list {
  margin-top: 20px;
  height: 208px;
  overflow-y: auto;
  scrollbar-width: thin;
}
.sound-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 48px;
  margin: 2px 0;
  padding: 2px 4px;
  border: 0;
  border-radius: 12px;
  transition:
    color 320ms ease,
    background 320ms ease;
  &.selected {
    background: linear-gradient(90deg, #ffffff05, transparent 80%);
  }
}
.sound-name {
  flex: 1;
  min-width: 0;
  text-align: left;
  justify-content: flex-start;
  background: transparent;
  border: 0;
  font-size: 12px;
  padding: 4px 6px;
  height: auto;
  min-height: 36px;
  span:last-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
.selection-dot {
  flex: 0 0 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--muted);
  opacity: 0.25;
  transition:
    opacity 300ms ease,
    box-shadow 300ms ease;
}
.selected .selection-dot {
  opacity: 1;
  background: var(--text);
  box-shadow: 0 0 10px #ffffff50;
}
.listen {
  width: 34px;
  height: 34px;
  padding: 8px;
  border-color: transparent;
  background: transparent;
  color: var(--muted);
  flex-shrink: 0;
  svg {
    width: 18px;
    height: 18px;
    fill: currentColor;
  }
}
.import-region {
  margin-top: 14px;
}
.import-prompt,
.fragment-reveal {
  display: grid;
  grid-template-rows: 1fr;
  opacity: 1;
  transition:
    grid-template-rows 460ms var(--motion-ease),
    opacity 300ms ease;
}
.import-prompt-inner,
.fragment-reveal-inner {
  min-height: 0;
  overflow: hidden;
}
.sound-tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 3px;
}
.inline-editor {
  margin-top: 0;
}
.import-prompt.collapsed,
.fragment-reveal-enter-from,
.fragment-reveal-leave-to {
  grid-template-rows: 0fr;
  opacity: 0;
}
.fragment-reveal-leave-active {
  pointer-events: none;
}
.import {
  font-size: 11px;
  border-radius: 999px;
  background: var(--glass-fill);
  border-color: var(--glass-edge);
  box-shadow: var(--glass-highlight);
}
.format-hint,
.hint {
  color: var(--muted);
  font-size: 10px;
  line-height: 1.65;
}
.hint {
  margin: 12px 0;
}
.file-input {
  display: none;
}
.volume {
  display: grid;
  grid-template-columns: auto minmax(40px, 1fr) 36px;
  align-items: center;
  gap: 12px;
  margin-top: 20px;
  font-size: 11px;
  color: var(--muted);
  input {
    appearance: none;
    width: 100%;
    height: 28px;
    margin: 0;
    background: transparent;
    cursor: pointer;
    &::-webkit-slider-runnable-track {
      height: 3px;
      border-radius: 999px;
      background: linear-gradient(90deg, #ffffff38, #ffffff12);
    }
    &::-moz-range-track {
      height: 3px;
      border-radius: 999px;
      background: #ffffff20;
    }
    &::-moz-range-progress {
      height: 3px;
      border-radius: 999px;
      background: #ffffff60;
    }
    &::-webkit-slider-thumb {
      appearance: none;
      width: 16px;
      height: 16px;
      margin-top: -6.5px;
      border-radius: 50%;
      border: 1px solid #ffffff75;
      background: linear-gradient(135deg, #e1dddd, #9f979d);
      box-shadow:
        0 2px 8px #0003,
        0 0 10px #ffffff12;
      transition: box-shadow 180ms;
    }
    &::-moz-range-thumb {
      width: 16px;
      height: 16px;
      border-radius: 50%;
      border: 1px solid #ffffff75;
      background: linear-gradient(135deg, #e1dddd, #9f979d);
      box-shadow: 0 2px 8px #0003;
    }
    &:hover::-webkit-slider-thumb {
      box-shadow: 0 0 0 4px #ffffff08;
    }
    &:disabled {
      cursor: default;
    }
  }
  output {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
}
@media (max-width: 480px) {
  .sound-row {
    padding-inline: 2px;
  }
  .listen {
    width: 40px;
    height: 40px;
  }
  .volume {
    gap: 8px;
  }
}
@media (prefers-reduced-motion: reduce) {
  *,
  *::before {
    transition: none !important;
  }
  .sound-content-enter-from,
  .sound-content-leave-to {
    transform: none;
  }
}
</style>
