import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick, reactive } from 'vue'
import { musicFiles } from '@/audio/musicLibrary'
import { useMusicStore, MUSIC_KEY } from '@/stores/music'
import { useWorkspaceAccessStore } from '@/stores/workspaceAccess'
const mocks = vi.hoisted(() => ({
  play: vi.fn<(...args: unknown[]) => Promise<boolean>>().mockResolvedValue(true),
  stop: vi.fn<() => void>(),
  timer: { isFocusing: true, state: 'running', task: { id: 'one', completed: false } },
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
  mocks.timer.isFocusing = true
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
    expect(mocks.play).toHaveBeenCalledWith(
      'Stillwater',
      undefined,
      0.35,
      true,
      expect.any(Function),
    )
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
      JSON.stringify({ enabled: true, selected: 'Soft Orbit', volume: 0.2 }),
    )
    const { music } = await setup()
    expect(music.selected).toBe('Soft Orbit')
    expect(music.volume).toBe(0.2)
    music.step(1)
    expect(music.selected).toBe('Stillwater')
    music.setVolume(5)
    expect(music.volume).toBe(1)
  })
})

it('stops on pause and preserves music during active overtime', async () => {
  const { music } = await setup()
  const timer = reactive(mocks.timer)
  music.focused = true
  music.setEnabled(true)
  await nextTick()
  expect(music.playing).toBe(true)
  timer.state = 'paused'
  timer.isFocusing = false
  expect(music.playing).toBe(false)
  timer.state = 'running'
  timer.isFocusing = true
  await nextTick()
  expect(music.playing).toBe(true)
  timer.state = 'expired'
  expect(music.playing).toBe(true)
  timer.isFocusing = false
  expect(music.playing).toBe(false)
})
it('cancels a pending preview when its settings panel closes', async () => {
  const { music } = await setup()
  let finish!: (value: boolean) => void
  mocks.play.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve
    }),
  )
  music.preview('Rainfall')
  music.endPreview()
  finish(true)
  await nextTick()
  expect(music.playing).toBe(false)
  expect(music.previewing).toBe('')
})
it('bounds previews and allows retry after autoplay rejection', async () => {
  vi.useFakeTimers()
  try {
    const { music } = await setup()
    music.preview('Rainfall')
    await nextTick()
    expect(music.previewing).toBe('Rainfall')
    await vi.advanceTimersByTimeAsync(15000)
    expect(music.playing).toBe(false)
    music.focused = true
    mocks.play.mockRejectedValueOnce(new Error('autoplay'))
    music.setEnabled(true)
    await nextTick()
    music.toggle()
    await nextTick()
    expect(music.playing).toBe(true)
  } finally {
    vi.useRealTimers()
  }
})

it('separates atmosphere and persists repeat/shuffle without changing timer', async () => {
  const { music } = await setup()
  music.category = 'atmosphere'
  expect(music.visibleTracks.map((track) => track.id)).toEqual(['Rainfall'])
  music.category = 'music'
  music.toggleShuffle()
  music.toggleRepeat()
  music.step(1)
  expect(music.selected).toBe('Soft Orbit')
  const saved = JSON.parse(localStorage.getItem(MUSIC_KEY)!)
  expect(saved.shuffle).toBe(true)
  expect(saved.repeat).toBe(false)
  expect(mocks.timer.state).toBe('running')
})

it('waits for the new owner library before automatic playback and resets absent preferences', async () => {
  const { access, music } = await setup()
  music.focused = true
  music.setEnabled(true)
  music.toggleShuffle()
  music.toggleRepeat()
  access.transition('waiting')
  localStorage.setItem(
    MUSIC_KEY,
    JSON.stringify({ enabled: true, selected: 'Stillwater', volume: 0.2 }),
  )
  let finish!: (files: Awaited<ReturnType<typeof musicFiles>>) => void
  vi.mocked(musicFiles).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve
    }),
  )
  mocks.play.mockClear()
  access.transition('owner')
  access.hydrated = true
  await nextTick()
  expect(mocks.play).not.toHaveBeenCalled()
  expect(music.shuffle).toBe(false)
  expect(music.repeat).toBe(true)
  finish([])
  await nextTick()
  await nextTick()
  expect(mocks.play).toHaveBeenCalledTimes(1)
})
