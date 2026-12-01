import { createDeadlineScheduler } from './deadlineScheduler'
import { watch } from 'vue'
import type { Pinia } from 'pinia'
import { useTimerStore } from './stores/timer'
import { useFocusHistoryStore } from './stores/focusHistory'
import { useWorkspaceAccessStore } from './stores/workspaceAccess'
import { useNotificationsStore } from './stores/notifications'

const installed = new WeakMap<Pinia, () => void>()
export function installTimerNotifications(pinia: Pinia) {
  const existing = installed.get(pinia)
  if (existing) return existing
  const access = useWorkspaceAccessStore(pinia)
  const timer = useTimerStore(pinia)
  const history = useFocusHistoryStore(pinia)
  const notifications = useNotificationsStore(pinia)
  const stopAccess = watch(
    () => [access.canEdit, access.generation] as const,
    ([editable]) => {
      notifications.stop()
      if (editable) notifications.refresh()
    },
    { immediate: true, flush: 'sync' },
  )
  const stopSession = watch(
    () =>
      [
        timer.selectedId,
        timer.state,
        history.sessions.find((s) => s.taskId === timer.selectedId)?.sessionId,
        timer.isFocusing,
      ] as const,
    (next, previous) => {
      if (next[0] !== previous[0] || next[2] !== previous[2] || !next[3] || next[1] !== 'expired')
        notifications.stop()
    },
    { flush: 'sync' },
  )
  // Each running -> expired transition produces a new event, including after
  // Reset or Add time. Restore emits none; mounting never replays the last event.
  // Visibility and tick latency are not evidence of duplicate playback.
  const stopExpiry = watch(
    () => timer.countdownExpiry,
    (event) => {
      if (
        !event ||
        !access.canEdit ||
        !timer.isFocusing ||
        timer.state !== 'expired' ||
        event.taskId !== timer.selectedId
      )
        return
      notifications.notifyExpiry()
    },
    { flush: 'sync' },
  )
  const scheduler = createDeadlineScheduler(() => {
    if (access.canEdit && timer.state === 'running') timer.sync()
  })
  const stopDeadline = watch(
    () =>
      [access.canEdit, access.generation, timer.selectedId, timer.state, timer.deadline] as const,
    () =>
      scheduler.schedule(access.canEdit && timer.state === 'running' ? timer.deadline : undefined),
    { immediate: true, flush: 'sync' },
  )
  function visibility() {
    // Preview belongs to Settings; timer alerts must also work in the background.
    if (document.hidden) notifications.cancelPreview()
  }
  function gesture(event: Event) {
    if (event.isTrusted && access.canEdit && !document.hidden) notifications.enableSound()
  }
  document.addEventListener('visibilitychange', visibility)
  document.addEventListener('pointerdown', gesture, true)
  document.addEventListener('keydown', gesture, true)
  document.addEventListener('click', gesture, true)
  const dispose = () => {
    stopDeadline()
    scheduler.dispose()
    stopExpiry()
    stopAccess()
    stopSession()
    notifications.releaseAudio()
    document.removeEventListener('visibilitychange', visibility)
    document.removeEventListener('pointerdown', gesture, true)
    document.removeEventListener('keydown', gesture, true)
    document.removeEventListener('click', gesture, true)
    installed.delete(pinia)
  }
  installed.set(pinia, dispose)
  return dispose
}
