import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { useMusicStore, MUSIC_KEY } from '@/stores/music'
import { useWorkspaceAccessStore } from '@/stores/workspaceAccess'
const mocks = vi.hoisted(() => ({
  play: vi.fn<(...args: unknown[]) => Promise<boolean>>().mockResolvedValue(true),
  stop: vi.fn<() => void>(),
  timer: { state: 'running', task: { id: 'one', completed: false } },
}))
vi.mock('@/audio/musicAudio', () => ({
  musicPresets: ['Stillwater', 'Soft Orbit', 'Rainfall'],
  createMusicAudio: () => ({
    play: mocks.play,
    stop: mocks.stop,
    volume: vi.fn<() => void>(),
    dispose: vi.fn<() => void>(),
  }),
}))
vi.mock('@/audio/musicLibrary', () => ({
  musicFiles: vi.fn<() => Promise<unknown[]>>().mockResolvedValue([]),
  validMusicFile: () => false,
}))
vi.mock('@/stores/timer', async () => {
  const { reactive } = await import('vue')
  return { useTimerStore: () => reactive(mocks.timer) }
})
beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  vi.clearAllMocks()
  mocks.timer.state = 'running'
})
async function setup() {
  const access = useWorkspaceAccessStore()
  access.transition('owner')
  access.hydrated = true
  const music = useMusicStore()
  await nextTick()
  await nextTick()
  return { access, music }
}
describe('background music isolation and lifecycle', () => {
  it('requires active focus and persists opt-in', async () => {
    const { music } = await setup()
    music.setEnabled(true)
    expect(mocks.play).not.toHaveBeenCalled()
    music.focused = true
    expect(mocks.play).toHaveBeenCalledWith('Stillwater', undefined, 0.35)
    expect(JSON.parse(localStorage.getItem(MUSIC_KEY)!).enabled).toBe(true)
    music.focused = false
    expect(music.playing).toBe(false)
  })
  it('stops and blocks controls when ownership is lost', async () => {
    const { access, music } = await setup()
    music.focused = true
    music.setEnabled(true)
    access.transition('waiting')
    const count = mocks.play.mock.calls.length
    music.preview('Rainfall')
    music.toggle()
    expect(mocks.play).toHaveBeenCalledTimes(count)
    expect(music.playing).toBe(false)
  })
  it('handles playback rejection without changing the timer', async () => {
    const { music } = await setup()
    mocks.play.mockRejectedValueOnce(new Error('blocked'))
    music.focused = true
    music.setEnabled(true)
    await nextTick()
    await nextTick()
    expect(music.notice).toContain('could not play')
    expect(mocks.timer.state).toBe('running')
  })
  it('restores preferences and wraps track navigation', async () => {
    localStorage.setItem(
      MUSIC_KEY,
      JSON.stringify({ enabled: true, selected: 'Rainfall', volume: 0.2 }),
    )
    const { music } = await setup()
    expect(music.selected).toBe('Rainfall')
    expect(music.volume).toBe(0.2)
    music.step(1)
    expect(music.selected).toBe('Stillwater')
    music.setVolume(5)
    expect(music.volume).toBe(1)
  })
})
