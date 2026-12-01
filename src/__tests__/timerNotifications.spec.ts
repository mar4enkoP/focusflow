import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { disposePinia, setActivePinia, type Pinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import NotificationSettings from '@/components/NotificationSettings.vue'
import NotificationPlayback from '@/components/NotificationPlayback.vue'
import type { AudibleMode, createNotificationAudio } from '@/audio/notificationAudio'
import { NOTIFICATION_KEY } from '@/audio/notificationAudio'
import { installTimerNotifications } from '@/timerNotifications'
import { useNotificationsStore } from '@/stores/notifications'
import { useTasksStore } from '@/stores/tasks'
import { useTimerStore } from '@/stores/timer'
import { useFocusHistoryStore } from '@/stores/focusHistory'
import { useWorkspaceAccessStore } from '@/stores/workspaceAccess'
import { createOwnedPinia } from './workspaceTestUtils'

const fake = vi.hoisted(() => ({
  changed: undefined as ((value: AudibleMode | undefined) => void) | undefined,
  failed: undefined as ((reason: 'blocked' | 'failed' | 'unavailable') => void) | undefined,
  play: vi.fn<(mode: AudibleMode) => void>(),
  stop: vi.fn<() => void>(),
  unlock: vi.fn<() => Promise<void>>(),
  dispose: vi.fn<() => void>(),
}))
vi.mock('@/audio/notificationAudio', async (original) => ({
  ...(await original<typeof import('@/audio/notificationAudio')>()),
  createNotificationAudio: vi.fn<typeof createNotificationAudio>((changed, failed) => {
    fake.changed = changed
    fake.failed = failed
    return {
      play: fake.play,
      stop: fake.stop,
      unlock: fake.unlock,
      release: fake.stop,
      dispose: fake.dispose,
      setVolume: vi.fn<(value: number) => void>(),
      decode: vi.fn<(blob: Blob) => Promise<AudioBuffer>>(),
    }
  }),
}))
vi.mock('@/audio/soundLibrary', async (original) => ({
  ...(await original<typeof import('@/audio/soundLibrary')>()),
  soundFiles: vi.fn<() => Promise<[]>>().mockResolvedValue([]),
}))
const cleanups: Array<() => void> = []
const instances: Pinia[] = []
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(200000)
  localStorage.clear()
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  fake.play.mockReset().mockImplementation((mode) => fake.changed?.(mode))
  fake.stop.mockReset().mockImplementation(() => fake.changed?.(undefined))
  fake.unlock.mockReset().mockResolvedValue(undefined)
})
afterEach(() => {
  cleanups.splice(0).forEach((stop) => stop())
  instances.splice(0).forEach(disposePinia)
  vi.restoreAllMocks()
  vi.useRealTimers()
})
function setup(mode: 'silent' | 'chime' | 'alarm' = 'chime') {
  const pinia = createOwnedPinia()
  instances.push(pinia)
  setActivePinia(pinia)
  const access = useWorkspaceAccessStore(pinia)
  const tasks = useTasksStore(pinia)
  tasks.save({ title: 'Focus', duration: 1, category: 'Work' })
  const timer = useTimerStore(pinia)
  timer.select(tasks.tasks[0]!.id)
  const history = useFocusHistoryStore(pinia)
  const stop = installTimerNotifications(pinia)
  cleanups.push(stop)
  const notifications = useNotificationsStore(pinia)
  notifications.selectMode(mode)
  const tick = (ms = 1000) => {
    vi.advanceTimersByTime(ms)
    timer.sync()
  }
  const expire = () => {
    for (let i = 0; i < 60; i++) tick()
  }
  return { pinia, access, tasks, timer, history, notifications, tick, expire, stop }
}

describe('live countdown notifications', () => {
  it('notifies once at zero while overtime continues without completing the task', () => {
    const { timer, tasks, history, expire, tick } = setup()
    timer.start()
    expire()
    expect(fake.play).toHaveBeenCalledExactlyOnceWith('chime', 0, undefined)
    expect(timer.state).toBe('expired')
    expect(timer.isFocusing).toBe(true)
    expect(tasks.tasks[0]!.completed).toBe(false)
    tick()
    timer.continueFocus()
    tick()
    expect(history.sessions[0]!.actualMs).toBe(62000)
    expect(fake.play).toHaveBeenCalledTimes(1)
  })

  it('receives zero crossings inside another timer action, not only public sync calls', () => {
    const { timer, notifications, tick } = setup('alarm')
    timer.start()
    for (let i = 0; i < 59; i++) tick()
    vi.advanceTimersByTime(1000)
    // pause reconciles through a private function, bypassing Pinia's sync hook.
    timer.pause()
    expect(fake.play).toHaveBeenCalledExactlyOnceWith('alarm', 0, undefined)
    expect(timer.countdownExpiry?.taskId).toBe(timer.selectedId)
    expect(timer.snapshot()).not.toHaveProperty('countdownExpiry')
    expect(notifications.playing).toBeUndefined()
    timer.continueFocus()
    tick()
    expect(fake.play).toHaveBeenCalledTimes(1)
  })

  it('restoring an overdue running snapshot never emits a live zero-crossing event', () => {
    const { timer, tick } = setup()
    timer.start()
    const saved = timer.snapshot()
    for (let i = 0; i < 59; i++) tick()
    vi.setSystemTime(Date.now() + 1000)
    timer.restore(saved)
    expect(timer.state).toBe('expired')
    expect(timer.countdownExpiry).toBeUndefined()
    expect(fake.play).not.toHaveBeenCalled()
  })

  it('consumes silent expiry without replay when an audible mode is selected later', () => {
    const { timer, notifications, expire, tick } = setup('silent')
    timer.start()
    expire()
    expect(fake.play).not.toHaveBeenCalled()
    notifications.selectMode('alarm')
    tick()
    expect(fake.play).not.toHaveBeenCalled()
  })

  it('manual stop changes only audio and does not replay during overtime', () => {
    const { timer, notifications, expire, tick } = setup('alarm')
    timer.start()
    expire()
    expect(notifications.playing).toBe('alarm')
    const before = timer.snapshot()
    notifications.stop()
    expect(notifications.playing).toBeUndefined()
    expect(timer.snapshot()).toEqual(before)
    expect(timer.isFocusing).toBe(true)
    tick()
    expect(fake.play).toHaveBeenCalledTimes(1)
  })

  it.each(['pause', 'reset', 'addTime', 'complete'] as const)('stops sound on %s', (action) => {
    const { timer, notifications, expire } = setup('alarm')
    timer.start()
    expire()
    timer[action]()
    expect(notifications.playing).toBeUndefined()
  })

  it('stops on deletion and when changing the selected task', () => {
    const { tasks, timer, notifications, expire } = setup('alarm')
    timer.start()
    expire()
    tasks.remove(timer.selectedId!)
    expect(notifications.playing).toBeUndefined()
    tasks.save({ title: 'Next', duration: 1, category: 'Study' })
    timer.select(tasks.tasks[0]!.id)
    timer.start()
    expire()
    tasks.save({ title: 'Other', duration: 1, category: 'Work' })
    timer.select(tasks.tasks[1]!.id)
    expect(notifications.playing).toBeUndefined()
  })

  it('stops on ownership loss and cannot notify from a stale tab', () => {
    const { timer, notifications, access, expire, tick } = setup('alarm')
    timer.start()
    expire()
    access.transition('waiting')
    expect(notifications.playing).toBeUndefined()
    tick()
    expect(fake.play).toHaveBeenCalledTimes(1)
    expect(notifications.selectMode('chime')).toBeUndefined()
    expect(localStorage.getItem(NOTIFICATION_KEY)).toBe('alarm')
  })

  it('never replays expired recovery or takeover snapshots, even if the old save was running', () => {
    const { timer, history, tasks, access, expire, tick } = setup()
    timer.start()
    const old = timer.snapshot()
    const focus = JSON.parse(JSON.stringify(history.snapshot()))
    expire()
    access.transition('waiting')
    access.transition('owner')
    access.hydrating = true
    history.restore(focus, tasks.tasks, old.selectedId)
    timer.restore(old)
    access.hydrating = false
    access.hydrated = true
    access.generation += 1
    tick()
    expect(timer.state).toBe('expired')
    expect(fake.play).toHaveBeenCalledTimes(1)
  })

  it('restoring an already expired timer after reload does not sound', () => {
    const old = setup()
    old.timer.start()
    old.expire()
    const snapshot = old.timer.snapshot()
    old.stop()
    const fresh = setup()
    fresh.tasks.tasks = old.tasks.tasks.map((task) => ({ ...task }))
    fresh.history.restore(old.history.snapshot(), fresh.tasks.tasks, snapshot.selectedId)
    fresh.timer.restore(snapshot)
    fresh.tick()
    expect(fake.play).toHaveBeenCalledTimes(1)
  })

  it('does not install duplicate observers or replay on interface recovery', () => {
    const { pinia, timer, stop, expire, tick } = setup()
    expect(installTimerNotifications(pinia)).toBe(stop)
    timer.start()
    expire()
    stop()
    cleanups.push(installTimerNotifications(pinia))
    tick()
    expect(fake.play).toHaveBeenCalledTimes(1)
  })

  it('expires while hidden without a mounted UI or a manual sync call', () => {
    const { timer } = setup('alarm')
    timer.start()
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    document.dispatchEvent(new Event('visibilitychange'))
    vi.advanceTimersByTime(60000)
    expect(timer.state).toBe('expired')
    expect(fake.play).toHaveBeenCalledExactlyOnceWith('alarm', 0, undefined)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(fake.play).toHaveBeenCalledTimes(1)
  })

  it('notifies in a hidden owner tab exactly once, including after returning', () => {
    const { timer, expire, tick } = setup()
    timer.start()
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    document.dispatchEvent(new Event('visibilitychange'))
    expire()
    expect(fake.play).toHaveBeenCalledExactlyOnceWith('chime', 0, undefined)
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
    document.dispatchEvent(new Event('visibilitychange'))
    tick()
    expect(fake.play).toHaveBeenCalledTimes(1)
  })

  it('notifies once after a delayed tick but retains backwards-clock recovery', () => {
    const { timer, tick } = setup()
    timer.start()
    tick(120000)
    expect(timer.state).toBe('expired')
    expect(fake.play).toHaveBeenCalledTimes(1)
    timer.reset()
    timer.start()
    vi.setSystemTime(Date.now() - 10000)
    timer.sync()
    expect(timer.state).toBe('paused')
    expect(fake.play).toHaveBeenCalledTimes(1)
  })

  it('consumes playback failures rather than retrying or altering overtime', () => {
    const { timer, notifications, expire, tick } = setup()
    fake.play.mockImplementationOnce(() => fake.failed?.('failed'))
    timer.start()
    expire()
    tick()
    expect(fake.play).toHaveBeenCalledTimes(1)
    expect(notifications.notice).toContain('Could not play')
    expect(notifications.playbackNotice).toContain('Could not play')
    expect(timer.isFocusing).toBe(true)
    expect(timer.state).toBe('expired')
  })

  it('can notify a future countdown after takeover, once the new owner has hydrated', () => {
    const { timer, access, notifications, tick, expire } = setup()
    timer.start()
    tick()
    const saved = timer.snapshot()
    access.transition('waiting')
    access.transition('owner')
    access.hydrating = true
    timer.restore(saved)
    access.hydrating = false
    access.hydrated = true
    access.generation += 1
    notifications.enableSound()
    expire()
    expect(fake.play).toHaveBeenCalledExactlyOnceWith('chime', 0, undefined)
  })

  it('keeps an active timer alarm playing on hiding without starting a second one on return', () => {
    const { timer, notifications, expire, tick } = setup('alarm')
    timer.start()
    expire()
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(notifications.playing).toBe('alarm')
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
    document.dispatchEvent(new Event('visibilitychange'))
    tick()
    expect(fake.play).toHaveBeenCalledTimes(1)
  })

  it.each(['chime', 'alarm'] as const)('notifies on every reset/start cycle in %s mode', (mode) => {
    const { timer, notifications, expire, tick } = setup(mode)
    for (let cycle = 1; cycle <= 3; cycle++) {
      timer.reset()
      expect(timer.countdownExpiry).toBeUndefined()
      timer.start()
      expire()
      expect(fake.play).toHaveBeenCalledTimes(cycle)
      expect(notifications.playing).toBe(mode)
      notifications.stop()
      tick()
      expect(fake.play).toHaveBeenCalledTimes(cycle)
      expect(timer.isFocusing).toBe(true)
    }
  })

  it('rearms after Add time without replaying the previous expiry', () => {
    const { timer, expire, tick } = setup('alarm')
    timer.start()
    expire()
    timer.addTime()
    timer.continueFocus()
    for (let i = 0; i < 300; i++) tick()
    expect(fake.play).toHaveBeenCalledTimes(2)
    tick()
    expect(fake.play).toHaveBeenCalledTimes(2)
  })
})

describe('notification preferences', () => {
  it('exposes accessible mode controls and persists selection only for the owner', async () => {
    const { pinia, access } = setup('silent')
    const wrapper = mount(NotificationSettings, { global: { plugins: [pinia] } })
    try {
      const buttons = wrapper.findAll('.mode-toolbar button')
      expect(buttons).toHaveLength(3)
      expect(buttons[2]!.attributes('aria-pressed')).toBe('true')
      expect(wrapper.get('fieldset').attributes('disabled')).toBeDefined()
      await buttons[1]!.trigger('click')
      expect(buttons[1]!.attributes('aria-pressed')).toBe('true')
      expect(buttons[2]!.attributes('aria-pressed')).toBe('false')
      expect(wrapper.get('fieldset').attributes('disabled')).toBeUndefined()
      expect(localStorage.getItem(NOTIFICATION_KEY)).toBe('alarm')
      access.transition('waiting')
      await nextTick()
      expect(buttons.every((button) => button.attributes('disabled') !== undefined)).toBe(true)
    } finally {
      wrapper.unmount()
    }
  })

  it('morphs the focus bell into Stop without pausing overtime or muting future alerts', async () => {
    const { pinia, timer, expire } = setup('alarm')
    const wrapper = mount(NotificationPlayback, { global: { plugins: [pinia] } })
    try {
      timer.start()
      expire()
      await nextTick()
      expect(wrapper.find('[role="status"]').exists()).toBe(true)
      expect(wrapper.get('button').classes()).toContain('stopping')
      await wrapper.get('button').trigger('click')
      expect(wrapper.get('button').classes()).not.toContain('stopping')
      expect(wrapper.get('button').attributes('aria-pressed')).toBe('false')
      expect(localStorage.getItem(NOTIFICATION_KEY)).toBe('alarm')
      expect(timer.state).toBe('expired')
      expect(timer.isFocusing).toBe(true)
    } finally {
      wrapper.unmount()
    }
  })

  it('keeps preview controls in the sound row and leaves the focus bell in mute mode', async () => {
    const { pinia, notifications } = setup('chime')
    const settings = mount(NotificationSettings, { global: { plugins: [pinia] } })
    const focus = mount(NotificationPlayback, { global: { plugins: [pinia] } })
    try {
      const preview = settings.findAll('.listen')[0]!
      await preview.trigger('click')
      await Promise.resolve()
      await nextTick()
      expect(notifications.previewing).toBe('Crystal')
      expect(preview.attributes('aria-label')).toContain('Stop sound')
      expect(focus.get('button').classes()).not.toContain('stopping')
      expect(settings.find('.stop').exists()).toBe(false)
      await preview.trigger('click')
      expect(notifications.playing).toBeUndefined()
      expect(preview.attributes('aria-label')).toContain('Preview sound')
      await preview.trigger('click')
      await Promise.resolve()
      await nextTick()
      settings.unmount()
      expect(notifications.playing).toBeUndefined()
    } finally {
      if (settings.exists()) settings.unmount()
      focus.unmount()
    }
  })

  it.each(['silent', 'chime', 'alarm'] as const)(
    'persists and restores %s without playing',
    (mode) => {
      setup(mode)
      expect(localStorage.getItem(NOTIFICATION_KEY)).toBe(mode)
      const pinia = createOwnedPinia()
      instances.push(pinia)
      const restored = useNotificationsStore(pinia)
      restored.refresh()
      expect(restored.mode).toBe(mode)
      expect(fake.play).not.toHaveBeenCalled()
    },
  )

  it('defaults missing or invalid preferences to silent without overwriting damaged data', () => {
    const { notifications } = setup()
    localStorage.removeItem(NOTIFICATION_KEY)
    notifications.refresh()
    expect(notifications.mode).toBe('silent')
    expect(notifications.storageNotice).toBe('')
    localStorage.setItem(NOTIFICATION_KEY, 'invalid')
    notifications.refresh()
    expect(notifications.mode).toBe('silent')
    expect(notifications.storageNotice).toContain('could not be loaded')
    expect(localStorage.getItem(NOTIFICATION_KEY)).toBe('invalid')
  })

  it('retains the in-memory preference and timer when storage fails', () => {
    const { notifications, timer } = setup()
    const before = timer.snapshot()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied')
    })
    expect(() => notifications.selectMode('alarm')).not.toThrow()
    expect(notifications.mode).toBe('alarm')
    expect(notifications.storageNotice).toContain('Could not save')
    expect(timer.snapshot()).toEqual(before)
  })
})
