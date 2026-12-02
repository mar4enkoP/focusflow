<script setup lang="ts">
import { t } from '@/i18n'
import { ref } from 'vue'
import { getActivePinia } from 'pinia'
import SettingsSurface from './SettingsSurface.vue'
import AppIcon from './AppIcon.vue'
import { useWorkspaceAccessStore } from '@/stores/workspaceAccess'
import { exportBackup, readBackup, replaceWorkspace } from '@/workspaceTransfer'
const pinia = getActivePinia()!
const access = useWorkspaceAccessStore()
const file = ref<HTMLInputElement>()
const pending = ref<'import' | 'reset'>()
const backup = ref<Record<string, string>>()
const notice = ref('')
async function choose(event: Event) {
  const input = event.target as HTMLInputElement
  const selected = input.files?.[0]
  input.value = ''
  if (!selected) return
  notice.value = ''
  try {
    if (selected.size > 10_000_000) throw new Error('too large')
    backup.value = readBackup(await selected.text())
    pending.value = 'import'
  } catch {
    notice.value = 'This file is not a valid FocusFlow backup. Your data has not changed.'
  }
}
function download() {
  try {
    exportBackup(pinia)
    notice.value = 'Backup downloaded.'
  } catch {
    notice.value = 'Could not export data. Please try again.'
  }
}
function confirm() {
  try {
    replaceWorkspace(pinia, pending.value === 'import' ? backup.value : undefined)
  } catch {
    notice.value = 'Could not update storage. Keep this tab open and try again.'
    pending.value = undefined
  }
}
</script>
<template>
  <div class="data-actions">
    <button type="button" :aria-label="t('Export recovery JSON')" @click="download">
      <AppIcon name="down" /><span>{{ t('Export JSON') }}</span
      ><AppIcon name="arrow" class="action-arrow" />
    </button>
    <button type="button" :disabled="!access.canEdit" @click="file?.click()">
      <AppIcon name="up" /><span>{{ t('Import JSON') }}</span
      ><AppIcon name="arrow" class="action-arrow" />
    </button>
    <input ref="file" type="file" accept=".json,application/json" hidden @change="choose" />
    <button type="button" :disabled="!access.canEdit" @click="pending = 'reset'">
      <AppIcon name="reset" /><span>{{ t('Reset workspace') }}</span
      ><AppIcon name="arrow" class="action-arrow" />
    </button>
  </div>
  <SettingsSurface
    v-if="pending"
    v-slot="{ close }"
    :title="t(pending === 'reset' ? 'Reset this device?' : 'Replace this workspace?')"
    @close="pending = undefined"
  >
    <div class="confirmation" role="alertdialog" aria-labelledby="confirm-data-title">
      <h4 id="confirm-data-title">
        {{ t(pending === 'reset' ? 'Reset this device?' : 'Replace this workspace?') }}
      </h4>
      <p>
        {{
          t(
            pending === 'reset'
              ? 'All tasks, history, remembered tasks and preferences on this device will be removed.'
              : 'Your current tasks, history and preferences will be replaced. Export a copy first if you need them.',
          )
        }}
      </p>
      <div class="confirmation-actions">
        <button type="button" @click="close">{{ t('Cancel') }}</button
        ><button type="button" :disabled="!access.canEdit" @click="confirm">
          {{ t(pending === 'reset' ? 'Reset everything' : 'Import backup') }}
        </button>
      </div>
    </div>
  </SettingsSurface>
  <p v-if="!access.canEdit" class="notice">
    {{ t('Data changes are available in the active tab.') }}
  </p>
  <p class="notice" role="status">{{ t(notice) }}</p>
</template>
<style scoped lang="scss">
.data-actions {
  display: grid;
  gap: 8px;
  margin-top: 20px;
}
.data-actions button {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: 26px minmax(0, 1fr) 22px;
  align-items: center;
  gap: 12px;
  width: 100%;
  height: auto;
  min-height: 54px;
  padding: 10px 14px;
  border: 1px solid var(--glass-edge);
  border-radius: 10px;
  background: linear-gradient(120deg, #ffffff04, #ffffff01);
  box-shadow:
    var(--glass-highlight),
    0 4px 12px #00000008;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.3;
  letter-spacing: -0.15px;
  text-align: left;
  transition:
    color 200ms ease,
    border-color 240ms ease;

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
  &:hover:not(:disabled),
  &:focus-visible {
    color: var(--text);
    background: linear-gradient(120deg, #ffffff04, #ffffff01);
    border-color: var(--form-glass-edge);
    &::before {
      opacity: 0.65;
    }
    .action-arrow {
      opacity: 1;
      transform: translateX(2px);
    }
  }
  &:focus-visible {
    outline-offset: -3px;
  }
  span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  svg {
    justify-self: center;
    width: 16px;
    height: 16px;
  }
  .action-arrow {
    width: 13px;
    height: 13px;
    opacity: 0.45;
    transition:
      opacity 200ms ease,
      transform 240ms var(--motion-ease);
  }
}
@media (max-width: 560px) {
  .data-actions button {
    min-height: 52px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .data-actions button,
  .data-actions button::before,
  .data-actions button .action-arrow {
    transition: none;
  }
}
.confirmation {
  margin-top: 20px;
  padding: 16px;
  background: var(--glass-fill);
  border: 1px solid var(--glass-edge);
  border-radius: 12px;
}
h4 {
  margin: 0;
  font-weight: 400;
  font-size: 13px;
}
p {
  font-size: 12px;
  line-height: 1.6;
  color: var(--muted);
}
.confirmation-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  button {
    font-size: 12px;
    padding: 8px 12px;
  }
}
.notice:empty {
  display: none;
}
</style>
