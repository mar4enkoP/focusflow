<script setup lang="ts">
defineProps<{ themeLocked?: boolean }>()
import { t } from '@/i18n'
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import SettingsPanel from './SettingsPanel.vue'
import AppIcon from './AppIcon.vue'
import SessionPlanner from './SessionPlanner.vue'
import ProductivityAnalytics from './ProductivityAnalytics.vue'
import { usePlannerStore } from '@/stores/planner'
import { useTasksStore } from '@/stores/tasks'
const planner = usePlannerStore()
const tasks = useTasksStore()
const emit = defineEmits<{
  focus: [id: string]
  active: [value: boolean, panel?: 'Planner' | 'Analytics' | 'Appearance' | 'Data']
  tasks: []
  'language-motion': []
}>()
const opened = ref<'Planner' | 'Analytics' | 'Settings'>()
const languagePreview = ref(false)
const settingsSection = ref<'Appearance' | 'Data' | 'Language' | 'Music' | 'Notifications'>(
  'Language',
)
watch(
  [opened, settingsSection],
  ([value, section]) =>
    emit(
      'active',
      !!value,
      value === 'Settings' ? (section === 'Appearance' ? 'Appearance' : 'Data') : value,
    ),
  { flush: 'sync' },
)
const dialog = ref<HTMLElement>()
const navigation = ref<HTMLElement>()
const supportsPopover = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype
let opener: HTMLElement | undefined
async function open(panel: 'Planner' | 'Analytics' | 'Settings', event: MouseEvent) {
  opener = event.currentTarget as HTMLElement
  if (opened.value === panel) {
    close()
    return
  }
  if (panel === 'Settings') settingsSection.value = 'Language'
  opened.value = panel
  await nextTick()
  dialog.value?.showPopover?.()
  dialog.value?.querySelector<HTMLButtonElement>('button')?.focus()
}
function close() {
  dialog.value?.hidePopover?.()
  opened.value = undefined
  opener?.focus()
}
function outside(event: PointerEvent) {
  if (
    !opened.value ||
    dialog.value?.contains(event.target as Node) ||
    navigation.value?.contains(event.target as Node)
  )
    return
  dialog.value?.hidePopover?.()
  opened.value = undefined
}
function escape(event: KeyboardEvent) {
  if (opened.value && event.key === 'Escape') close()
}
onMounted(() => {
  document.addEventListener('pointerdown', outside)
  document.addEventListener('keydown', escape)
})
onUnmounted(() => {
  document.removeEventListener('pointerdown', outside)
  document.removeEventListener('keydown', escape)
})
function focus(id: string) {
  close()
  emit('focus', id)
}
function showTasks() {
  close()
  emit('tasks')
}
</script>
<template>
  <nav ref="navigation" :aria-label="t('Workspace tools')">
    <button
      type="button"
      :aria-label="t('Planner')"
      :aria-expanded="opened === 'Planner'"
      :title="
        t(
          planner.overrun
            ? 'A task exceeded its plan. Review the remaining schedule.'
            : 'Plan a focus session',
        )
      "
      @click="open('Planner', $event)"
    >
      <AppIcon name="list" /><span
        v-if="planner.overrun"
        class="review-dot"
        :aria-label="t('Schedule needs review')"
      ></span></button
    ><button
      type="button"
      :aria-label="t('Analytics')"
      :title="t('Analytics')"
      :aria-expanded="opened === 'Analytics'"
      @click="open('Analytics', $event)"
    >
      <AppIcon name="chart" />
    </button>
    <button
      class="settings-trigger"
      type="button"
      :aria-label="t('Settings')"
      :title="t('Settings')"
      :aria-expanded="opened === 'Settings'"
      @click="open('Settings', $event)"
    >
      <AppIcon name="settings" />
    </button>
  </nav>
  <div
    v-if="opened"
    ref="dialog"
    class="workspace-panel"
    :class="{ 'settings-panel': opened === 'Settings' }"
    role="dialog"
    aria-modal="false"
    :popover="supportsPopover ? 'manual' : undefined"
    aria-labelledby="tool-title"
    @keydown.esc.prevent.stop="close"
  >
    <div class="panel-content">
      <div class="heading" :class="{ 'preview-hidden': languagePreview }" :inert="languagePreview">
        <h2 id="tool-title">
          <AppIcon
            :name="opened === 'Planner' ? 'list' : opened === 'Settings' ? 'settings' : 'chart'"
          />{{ t(opened) }}
        </h2>
        <button type="button" :aria-label="t(`Close ${opened}`)" @click="close">
          <AppIcon name="close" />
        </button>
      </div>
      <SessionPlanner v-if="opened === 'Planner'" @focus="focus" />
      <ProductivityAnalytics v-else-if="opened === 'Analytics'" />
      <SettingsPanel
        :theme-locked="themeLocked"
        v-else
        v-model:section="settingsSection"
        @preview="languagePreview = $event"
        @motion="emit('language-motion')"
      />
    </div>
    <button
      v-if="opened !== 'Settings'"
      class="workspace-dock"
      type="button"
      :aria-label="t('Open task list')"
      @click="showTasks"
    >
      <span class="dock-count"
        ><strong>{{ t(tasks.remaining) }}</strong> {{ t(tasks.remaining === 1 ? 'task' : 'tasks')
        }}{{ t(' to do') }}</span
      >
      <span class="dock-time">{{ t(tasks.totalMinutes) }}{{ t(' min') }}</span>
      <AppIcon name="arrow" />
    </button>
  </div>
</template>
<style scoped lang="scss">
.workspace-panel.settings-panel {
  width: min(680px, calc(100vw - 32px));
}

nav {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 10px;
  button {
    position: relative;
    background: transparent;
    border-color: transparent;
    color: var(--muted);
    font-size: 12px;
    width: 38px;
    height: 30px;
    padding: 0;
    &:hover,
    &[aria-expanded='true'] {
      color: var(--text);
      background: var(--glass-hover);
      border-color: var(--glass-edge);
    }
  }
  .review-dot {
    position: absolute;
    top: 5px;
    right: 6px;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: var(--text);
  }
}
.workspace-panel {
  --panel-bottom: calc(clamp(88px, 16vh, 160px) + 8px);
  position: fixed;
  inset: auto 0 var(--panel-bottom);
  margin: 0 auto;
  z-index: 50;
  width: min(420px, calc(100vw - 32px));
  height: min(540px, calc(100svh - var(--panel-bottom) - 88px));
  max-height: calc(100svh - var(--panel-bottom) - 88px);
  overflow: visible;
  padding: 0;
  border: 0;
  background: transparent;
  animation: reveal 180ms var(--motion-ease);
}
.panel-content {
  position: relative;
  height: 100%;
  overflow-y: auto;
  padding: 22px;
  color: var(--text);
  color-scheme: dark;
  background: var(--workspace-glass);
  -webkit-backdrop-filter: blur(24px) saturate(115%);
  backdrop-filter: blur(24px) saturate(115%);
  border: 1px solid #ffffff14;
  border-radius: var(--panel-radius);
  box-shadow:
    0 16px 56px #0005,
    var(--glass-highlight);
  scrollbar-width: thin;
  scrollbar-color: #ffffff24 transparent;
}
.workspace-dock {
  position: absolute;
  top: calc(100% + 24px);
  left: 0;
  width: 100%;
  height: 44px;
  gap: 12px;
  padding: 0 8px;
  font-size: 12px;
  background: transparent;
  border: 0;
  border-radius: 6px;
  color: var(--muted);
  &:hover:not(:disabled) {
    background: transparent;
    color: var(--text);
  }
  .dock-count {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }
  strong {
    font-size: 24px;
    font-weight: 300;
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }
  .dock-time {
    margin-left: auto;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
}
.workspace-panel::backdrop {
  // Keep the actual arc visible to the panel's backdrop filter.
  background: transparent;
  pointer-events: none;
}
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .panel-content {
    background: #151216;
  }
}
.heading.preview-hidden {
  visibility: hidden;
  opacity: 0;
}
.heading {
  transition: opacity 180ms ease;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  h2 {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 15px;
    font-weight: 400;
    letter-spacing: -0.25px;
    margin: 0;
    svg {
      width: 18px;
      height: 18px;
      color: #d5d1d7;
    }
  }
  button {
    width: 28px;
    height: 28px;
    padding: 0;
    border-color: transparent;
    background: transparent;
    color: var(--muted);
  }
}
@media (prefers-reduced-motion: reduce) {
  .heading {
    transition: none;
  }
}
@keyframes reveal {
  from {
    transform: translateY(6px);
  }
  to {
    transform: translateY(0);
  }
}
@media (max-width: 480px) {
  nav {
    position: static;
    transform: none;
    margin-left: auto;
    gap: 6px;
    button {
      width: 32px;
      padding: 0;
    }
  }
  .panel-content {
    padding: 14px;
  }
}
</style>

<style lang="scss">
/* The hidden Settings list must not remain a scrollable surface behind its editor. */
.panel-content:has(.settings-surface) {
  overflow: clip;
  overscroll-behavior: none;
}
</style>
