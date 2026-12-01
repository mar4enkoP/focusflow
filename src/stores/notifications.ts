import { computed, onScopeDispose, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  createNotificationAudio,
  isNotificationMode,
  NOTIFICATION_KEY,
  type AudibleMode,
  type NotificationMode,
} from '@/audio/notificationAudio'
import {
  builtInSounds,
  defaultSoundSettings,
  validSoundSettings,
  soundIndex,
  soundFiles,
  validAudioFile,
  SOUND_SETTINGS_KEY,
  type CustomSound,
} from '@/audio/soundLibrary'
import { useWorkspaceAccessStore } from './workspaceAccess'

export const useNotificationsStore = defineStore('notifications', () => {
  const access = useWorkspaceAccessStore()
  const mode = ref<NotificationMode>('silent')
  const playing = ref<AudibleMode>()
  const notice = ref('')
  const playbackNotice = ref('')
  const storageNotice = ref('')
  const settings = ref(defaultSoundSettings())
  const audibleMode = computed<AudibleMode>(() =>
    mode.value === 'silent' ? (settings.value.lastMode ?? 'chime') : mode.value,
  )
  const files = ref<CustomSound[]>([])
  const busy = ref(false)
  const previewing = ref('')
  const buffers = new Map<string, AudioBuffer>()
  let closed = false
  let requestedPreview = ''
  let request = 0
  let libraryRequest = 0
  function persistSettings() {
    try {
      localStorage.setItem(SOUND_SETTINGS_KEY, JSON.stringify(settings.value))
    } catch {
      storageNotice.value = 'Could not save sound preferences. Changes stay in this visit.'
    }
  }
  function setVolume(value: number) {
    if (!access.canEdit || !Number.isFinite(value)) return
    settings.value.volume = Math.min(1, Math.max(0, value))
    audio.setVolume(settings.value.volume)
    persistSettings()
  }
  function selectSound(id: string) {
    if (!access.canEdit || mode.value === 'silent') return
    if (
      !builtInSounds[mode.value].some((name) => name === id) &&
      !files.value.some((file) => file.id === id)
    )
      return
    stop()
    settings.value[mode.value] = id
    persistSettings()
    void prepare(id)
  }
  async function prepare(id: string) {
    if (!id.startsWith('custom:') || buffers.has(id)) return
    const file = files.value.find((item) => item.id === id)
    if (!file) return
    const epoch = libraryRequest
    try {
      const buffer = await audio.decode(file.blob)
      if (epoch === libraryRequest && access.canEdit && files.value.some((item) => item.id === id))
        buffers.set(id, buffer)
    } catch {
      notice.value = 'Could not read this audio file.'
    }
  }
  async function loadLibrary() {
    const epoch = ++libraryRequest
    try {
      const loaded = await soundFiles('list')
      if (closed || epoch !== libraryRequest || !access.canEdit) return
      files.value = loaded
      for (const kind of ['chime', 'alarm'] as const) {
        if (closed || epoch !== libraryRequest || !access.canEdit) return
        const id = settings.value[kind]
        if (id.startsWith('custom:') && !loaded.some((file) => file.id === id)) {
          settings.value[kind] = defaultSoundSettings()[kind]
          notice.value = 'Custom sound unavailable. A built-in sound is selected.'
        }
        await prepare(settings.value[kind])
      }
    } catch {
      if (epoch === libraryRequest) notice.value = 'Local audio storage is unavailable.'
    }
  }
  async function importFile(file: File) {
    if (!access.canEdit || busy.value) return
    if (!validAudioFile(file)) {
      notice.value = 'Choose an audio file up to 10 MB.'
      return
    }
    if (files.value.length >= 20) {
      notice.value = 'You can keep up to 20 custom sounds.'
      return
    }
    const generation = access.generation
    const allowed = () => !closed && access.canEdit && generation === access.generation
    libraryRequest += 1
    busy.value = true
    notice.value = ''
    try {
      const buffer = await audio.decode(file)
      if (!Number.isFinite(buffer.duration) || buffer.duration <= 0) throw new Error('duration')
      if (!allowed()) return
      const item = {
        id: 'custom:' + crypto.randomUUID(),
        name: file.name,
        blob: file,
        duration: buffer.duration,
      }
      const loaded = await soundFiles('put', item, allowed)
      if (!allowed()) return
      files.value = loaded
      buffers.set(item.id, buffer)
      selectSound(item.id)
      return true
    } catch {
      notice.value = 'Could not import audio. This browser could not decode the file.'
    } finally {
      busy.value = false
    }
  }
  async function removeFile(id: string) {
    if (!access.canEdit || busy.value) return
    stop()
    const generation = access.generation
    const allowed = () => !closed && access.canEdit && generation === access.generation
    libraryRequest += 1
    busy.value = true
    try {
      const loaded = await soundFiles('delete', id, allowed)
      if (!allowed()) return
      files.value = loaded
      buffers.delete(id)
      for (const kind of ['chime', 'alarm'] as const)
        if (settings.value[kind] === id) settings.value[kind] = defaultSoundSettings()[kind]
      persistSettings()
    } catch {
      notice.value = 'Could not delete this sound.'
    } finally {
      busy.value = false
    }
  }
  function playSelected(kind: AudibleMode, id: string, preview = false) {
    playbackNotice.value = ''
    requestedPreview = preview ? id : ''
    if (id.startsWith('custom:') && !buffers.has(id)) {
      notice.value = 'Custom sound is not ready. Select it again or choose a built-in sound.'
      playbackNotice.value = notice.value
      return
    }
    audio.play(kind, soundIndex(kind, id), buffers.get(id))
  }
  async function preview(id: string) {
    if (!access.canEdit || document.hidden || mode.value === 'silent') return
    if (previewing.value === id && playing.value) {
      stop()
      return
    }
    stop()
    requestedPreview = id
    const ticket = request
    const kind = mode.value
    const generation = access.generation
    await audio.unlock()
    await prepare(id)
    if (
      ticket !== request ||
      !access.canEdit ||
      document.hidden ||
      generation !== access.generation
    )
      return
    playSelected(kind, id, true)
  }
  async function previewFragment(buffer: AudioBuffer) {
    if (!access.canEdit || document.hidden || mode.value === 'silent') return
    stop()
    requestedPreview = 'fragment'
    const ticket = request
    const generation = access.generation
    const kind = mode.value
    await audio.unlock()
    if (
      ticket !== request ||
      !access.canEdit ||
      document.hidden ||
      generation !== access.generation
    )
      return
    audio.play(kind, 0, buffer)
  }
  const audio = createNotificationAudio(
    (value) => {
      playing.value = value
      previewing.value = value ? requestedPreview : ''
      if (value) playbackNotice.value = ''
    },
    (reason) => {
      notice.value =
        reason === 'blocked'
          ? 'Sound was blocked. Enable sound before the next timer finishes.'
          : reason === 'unavailable'
            ? 'Notification audio is unavailable in this browser.'
            : 'Could not play the notification. Your timer is unchanged.'
      playbackNotice.value = notice.value
    },
  )
  function refresh() {
    mode.value = 'silent'
    settings.value = defaultSoundSettings()
    buffers.clear()
    storageNotice.value = ''
    try {
      const saved = localStorage.getItem(NOTIFICATION_KEY)
      if (saved !== null && !isNotificationMode(saved)) throw new Error('Invalid notification mode')
      if (isNotificationMode(saved)) mode.value = saved
      const raw = localStorage.getItem(SOUND_SETTINGS_KEY)
      if (raw !== null) {
        const parsed: unknown = JSON.parse(raw)
        if (!validSoundSettings(parsed)) throw new Error('Invalid sound settings')
        settings.value = parsed
      }
    } catch {
      mode.value = 'silent'
      storageNotice.value = 'Sound preferences could not be loaded. Silent mode is active.'
    }
    if (mode.value !== 'silent') settings.value.lastMode = mode.value
    audio.setVolume(settings.value.volume)
    void loadLibrary()
  }
  function stop() {
    requestedPreview = ''
    request += 1
    previewing.value = ''
    audio.stop()
  }
  function cancelPreview() {
    if (requestedPreview) stop()
  }
  function releaseAudio() {
    stop()
    libraryRequest += 1
    buffers.clear()
    audio.release()
  }
  function enableSound() {
    if (!access.canEdit || mode.value === 'silent' || document.hidden) return
    notice.value = ''
    void audio.unlock()
  }
  function selectMode(value: NotificationMode) {
    if (!access.canEdit || !isNotificationMode(value)) return
    playbackNotice.value = ''
    stop()
    mode.value = value
    if (value !== 'silent') {
      settings.value.lastMode = value
      persistSettings()
    }
    notice.value = ''
    storageNotice.value = ''
    try {
      localStorage.setItem(NOTIFICATION_KEY, value)
    } catch {
      storageNotice.value = 'Could not save sound preferences. Changes stay in this visit.'
    }
    enableSound()
  }
  function toggleMute() {
    selectMode(mode.value === 'silent' ? audibleMode.value : 'silent')
  }
  function notifyExpiry() {
    if (!access.canEdit || mode.value === 'silent') return
    stop()
    notice.value = ''
    playSelected(mode.value, settings.value[mode.value])
  }
  onScopeDispose(() => {
    closed = true
    releaseAudio()
    audio.dispose()
  })
  return {
    mode,
    audibleMode,
    playing,
    notice,
    playbackNotice,
    storageNotice,
    settings,
    files,
    busy,
    previewing,
    selectSound,
    setVolume,
    preview,
    previewFragment,
    importFile,
    removeFile,
    toggleMute,
    refresh,
    selectMode,
    enableSound,
    notifyExpiry,
    stop,
    cancelPreview,
    releaseAudio,
  }
})
