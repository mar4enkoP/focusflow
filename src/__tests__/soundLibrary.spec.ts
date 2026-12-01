import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { disposePinia } from 'pinia'
import { createOwnedPinia } from './workspaceTestUtils'
import { useNotificationsStore } from '@/stores/notifications'
import { useWorkspaceAccessStore } from '@/stores/workspaceAccess'
import {
  builtInSounds,
  defaultSoundSettings,
  validAudioFile,
  validSoundSettings,
  SOUND_SETTINGS_KEY,
  type CustomSound,
} from '@/audio/soundLibrary'
import type { AudibleMode, createNotificationAudio } from '@/audio/notificationAudio'

const fake = vi.hoisted(() => ({
  changed: undefined as ((mode: AudibleMode | undefined) => void) | undefined,
  decode: vi.fn<(blob: Blob) => Promise<AudioBuffer>>(),
  play: vi.fn<(mode: AudibleMode, variant?: number, buffer?: AudioBuffer) => void>(),
  stop: vi.fn<() => void>(),
  unlock: vi.fn<() => Promise<void>>(),
  volume: vi.fn<(value: number) => void>(),
  records: [] as CustomSound[],
  files:
    vi.fn<
      (
        action: string,
        value?: CustomSound | string,
        allowed?: () => boolean,
      ) => Promise<CustomSound[]>
    >(),
}))
vi.mock('@/audio/notificationAudio', async (original) => ({
  ...(await original<typeof import('@/audio/notificationAudio')>()),
  createNotificationAudio: vi.fn<typeof createNotificationAudio>((changed) => {
    fake.changed = changed
    return {
      play: fake.play,
      stop: fake.stop,
      unlock: fake.unlock,
      decode: fake.decode,
      setVolume: fake.volume,
      release: fake.stop,
      dispose: fake.stop,
    }
  }),
}))
vi.mock('@/audio/soundLibrary', async (original) => ({
  ...(await original<typeof import('@/audio/soundLibrary')>()),
  soundFiles: fake.files,
}))
let pinia: ReturnType<typeof createOwnedPinia>
beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  pinia = createOwnedPinia()
  fake.records = []
  fake.decode.mockResolvedValue({ duration: 2 } as AudioBuffer)
  fake.unlock.mockResolvedValue(undefined)
  fake.stop.mockImplementation(() => fake.changed?.(undefined))
  fake.play.mockImplementation((mode) => fake.changed?.(mode))
  fake.files.mockImplementation(async (action, value, allowed) => {
    if (allowed && !allowed()) throw new Error('ownership')
    if (action === 'put') fake.records.push(value as CustomSound)
    if (action === 'delete') fake.records = fake.records.filter((file) => file.id !== value)
    return [...fake.records]
  })
})
afterEach(() => {
  disposePinia(pinia)
  vi.restoreAllMocks()
})
const file = () => new File(['audio'], 'Personal.ogg', { type: 'audio/ogg' })

describe('sound library and preferences', () => {
  it('offers four chimes and four alarms with validated settings and file types', () => {
    expect(builtInSounds.chime).toHaveLength(4)
    expect(builtInSounds.alarm).toHaveLength(4)
    expect(validSoundSettings(defaultSoundSettings())).toBe(true)
    expect(validSoundSettings({ ...defaultSoundSettings(), volume: Infinity })).toBe(false)
    expect(validSoundSettings({ ...defaultSoundSettings(), alarm: 'https://external/audio' })).toBe(
      false,
    )
    expect(validAudioFile(file())).toBe(true)
    expect(validAudioFile(new File(['x'], 'recording.flac'))).toBe(true)
    expect(validAudioFile(new File([], 'empty.wav'))).toBe(false)
  })
  it('persists volume and separate selections for both audible modes', () => {
    const store = useNotificationsStore(pinia)
    store.selectMode('chime')
    store.selectSound('Bloom')
    store.selectMode('alarm')
    store.selectSound('Aurora')
    store.setVolume(0.3)
    expect(JSON.parse(localStorage.getItem(SOUND_SETTINGS_KEY)!)).toEqual({
      volume: 0.3,
      chime: 'Bloom',
      alarm: 'Aurora',
      lastMode: 'alarm',
    })
    store.refresh()
    expect(store.settings.volume).toBe(0.3)
    expect(fake.volume).toHaveBeenLastCalledWith(0.3)
    expect(fake.play).not.toHaveBeenCalled()
  })
  it('imports locally, previews the decoded file, and deletes with selection fallback', async () => {
    const store = useNotificationsStore(pinia)
    store.selectMode('chime')
    await store.importFile(file())
    const id = store.files[0]!.id
    expect(store.settings.chime).toBe(id)
    await store.preview(id)
    expect(fake.play).toHaveBeenCalledWith('chime', 0, expect.objectContaining({ duration: 2 }))
    expect(store.previewing).toBe(id)
    await store.preview(id)
    expect(store.playing).toBeUndefined()
    await store.removeFile(id)
    expect(store.files).toHaveLength(0)
    expect(store.settings.chime).toBe('Crystal')
  })
  it.each([0.05, 31, 240])(
    'accepts a playable import of %s seconds within the file size limit',
    async (duration) => {
      const store = useNotificationsStore(pinia)
      store.selectMode('chime')
      fake.decode.mockResolvedValueOnce({ duration } as AudioBuffer)
      await store.importFile(file())
      expect(store.files).toHaveLength(1)
      expect(store.settings.chime).toBe(store.files[0]!.id)
      expect(store.notice).toBe('')
    },
  )
  it('rejects invalid duration and failed decoding without writing files', async () => {
    const store = useNotificationsStore(pinia)
    fake.decode.mockResolvedValueOnce({ duration: 0 } as AudioBuffer)
    await store.importFile(file())
    fake.decode.mockRejectedValueOnce(new Error('codec'))
    await store.importFile(file())
    expect(fake.files).not.toHaveBeenCalled()
    expect(store.notice).toContain('Could not import')
    expect(store.busy).toBe(false)
  })
  it('discards a pending preview after stop or ownership loss', async () => {
    const store = useNotificationsStore(pinia)
    store.selectMode('chime')
    const pending = store.preview('Crystal')
    store.stop()
    await pending
    expect(fake.play).not.toHaveBeenCalled()
    const next = store.preview('Bloom')
    useWorkspaceAccessStore(pinia).transition('waiting')
    await next
    expect(fake.play).not.toHaveBeenCalled()
  })
  it('does not save an import that finishes decoding after ownership loss', async () => {
    const store = useNotificationsStore(pinia)
    const pending = store.importFile(file())
    useWorkspaceAccessStore(pinia).transition('waiting')
    await pending
    expect(fake.files).not.toHaveBeenCalled()
    expect(store.files).toHaveLength(0)
  })
  it('contains database write failures and preserves the existing selection', async () => {
    const store = useNotificationsStore(pinia)
    fake.files.mockRejectedValueOnce(new Error('quota'))
    await store.importFile(file())
    expect(store.settings.chime).toBe('Crystal')
    expect(store.notice).toContain('Could not import')
    expect(store.busy).toBe(false)
  })
  it('reloads a saved custom selection and prepares it without playing', async () => {
    const store = useNotificationsStore(pinia)
    store.selectMode('alarm')
    await store.importFile(file())
    const id = store.settings.alarm
    store.refresh()
    await flushPromises()
    expect(store.settings.alarm).toBe(id)
    expect(store.files[0]!.id).toBe(id)
    expect(fake.play).not.toHaveBeenCalled()
    store.notifyExpiry()
    expect(fake.play).toHaveBeenCalledWith('alarm', 0, expect.objectContaining({ duration: 2 }))
  })
  it('falls back when browser storage no longer contains the selected file', async () => {
    const store = useNotificationsStore(pinia)
    localStorage.setItem(
      SOUND_SETTINGS_KEY,
      JSON.stringify({ ...defaultSoundSettings(), chime: 'custom:missing' }),
    )
    store.refresh()
    await flushPromises()
    expect(store.settings.chime).toBe('Crystal')
    expect(store.notice).toContain('unavailable')
    expect(fake.play).not.toHaveBeenCalled()
  })

  it('mutes and restores the last audible mode and its selection across refresh', () => {
    const store = useNotificationsStore(pinia)
    store.selectMode('alarm')
    store.selectSound('Aurora')
    store.toggleMute()
    expect(store.mode).toBe('silent')
    expect(store.audibleMode).toBe('alarm')
    store.refresh()
    store.toggleMute()
    expect(store.mode).toBe('alarm')
    expect(store.settings.alarm).toBe('Aurora')
    expect(fake.play).not.toHaveBeenCalled()
  })

  it('uses the single player for fragment preview and cancels pending preview on timer expiry', async () => {
    const store = useNotificationsStore(pinia)
    store.selectMode('chime')
    const buffer = { duration: 5 } as AudioBuffer
    await store.previewFragment(buffer)
    expect(store.previewing).toBe('fragment')
    expect(fake.play).toHaveBeenLastCalledWith('chime', 0, buffer)
    store.cancelPreview()
    expect(store.playing).toBeUndefined()
    fake.play.mockClear()
    const pending = store.previewFragment(buffer)
    store.notifyExpiry()
    await pending
    expect(fake.play).toHaveBeenCalledExactlyOnceWith('chime', 0, undefined)
    expect(store.previewing).toBe('')
  })
})
