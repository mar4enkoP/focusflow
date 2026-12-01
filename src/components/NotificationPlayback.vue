<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/i18n'
import { useNotificationsStore } from '@/stores/notifications'
import { useWorkspaceAccessStore } from '@/stores/workspaceAccess'
import NotificationBell from './NotificationBell.vue'
const notifications = useNotificationsStore()
const access = useWorkspaceAccessStore()
const sounding = computed(() => !!notifications.playing && !notifications.previewing)
</script>

<template>
  <div class="focus-notification-control">
    <NotificationBell
      :muted="notifications.mode === 'silent'"
      :stopping="sounding"
      :disabled="!access.canEdit"
      @click="sounding ? notifications.stop() : notifications.toggleMute()"
    />
    <span class="sr-only" role="status">{{
      sounding ? t(notifications.playing === 'alarm' ? 'Alarm playing' : 'Chime playing') : ''
    }}</span>
  </div>
</template>

<style scoped lang="scss">
// Reserve the expanded width so the progress bar never moves when sound starts.
.focus-notification-control {
  --notification-control-size: 56px;
  width: 100px;
  flex: 0 0 100px;
  display: flex;
  align-items: center;
  justify-content: flex-start;
}
</style>
