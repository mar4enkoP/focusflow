import { computed, onScopeDispose, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { createMusicAudio, musicPresets } from '@/audio/musicAudio'
import { musicFiles, validMusicFile, type MusicFile } from '@/audio/musicLibrary'
import { musicMetadata } from '@/audio/musicMetadata'
import { decodeSource } from '@/audio/audioFragment'
import { useWorkspaceAccessStore } from './workspaceAccess'
import { useTimerStore } from './timer'

export const MUSIC_KEY = 'focusflow.music.v1'
export const useMusicStore = defineStore('music', () => {
  const access = useWorkspaceAccessStore()
  const timer = useTimerStore()
  const shuffle = ref(false)
  const repeat = ref(true)
  const category = ref<'music' | 'atmosphere'>('music')
  const enabled = ref(false)
  const selected = ref<string>(musicPresets[0])
  const volume = ref(0.35)
  const files = ref<MusicFile[]>([])
  const libraryReady = ref(false)
  const focused = ref(false)
  const playing = ref(false)
  const previewing = ref('')
  const notice = ref('')
  const busy = ref(false)
  const paused = ref(false)
  const tracks = computed(() => [
    ...musicPresets.map((id) => ({
      id,
      name: id,
      artist: 'FocusFlow',
      duration: 16,
      category: (['Rainfall', 'Ocean'].includes(id) ? 'atmosphere' : 'music') as
        'music' | 'atmosphere',
      artwork: undefined as Blob | undefined,
    })),
    ...files.value,
  ])
  const currentTrack = computed(() => tracks.value.find((track) => track.id === selected.value))
  const visibleTracks = computed(() =>
    tracks.value.filter((track) => (track.category ?? 'music') === category.value),
  )
  const title = computed(
    () => tracks.value.find((track) => track.id === selected.value)?.name ?? selected.value,
  )
  const active = computed(
    () =>
      access.canEdit &&
      libraryReady.value &&
      focused.value &&
      !!timer.task &&
      !timer.task.completed &&
      timer.isFocusing,
  )
  const audio = createMusicAudio(() => {
    stop()
    notice.value = 'Music could not play. Try Play again.'
  })
  let epoch = 0
  let libraryEpoch = 0
  let closed = false
  let previewTimer: ReturnType<typeof setTimeout> | undefined
  function stop(reset = false) {
    epoch++
    clearTimeout(previewTimer)
    audio.stop(reset)
    playing.value = false
    previewing.value = ''
  }
  async function play(id: string, preview = false, draft?: Blob) {
    stop(preview || id !== selected.value)
    const ticket = epoch
    previewing.value = preview ? id : ''
    try {
      const file = files.value.find((item) => item.id === id)
      if (!draft && !musicPresets.some((preset) => preset === id) && !file)
        throw new Error('Missing audio')
      const started = await audio.play(
        id,
        draft ?? file?.blob,
        volume.value,
        preview || repeat.value,
        () => {
          if (preview) {
            stop(true)
            reconcile()
          } else if (active.value && enabled.value) step(1)
        },
      )
      if (ticket !== epoch || !access.canEdit) return
      playing.value = started
      previewing.value = preview ? id : ''
      notice.value = ''
      if (preview)
        previewTimer = setTimeout(() => {
          stop(true)
          reconcile()
        }, 15000)
    } catch {
      if (ticket === epoch) {
        stop(true)
        notice.value = 'Music could not play. Try Play again.'
      }
    }
  }
  function reconcile() {
    if (!active.value || !enabled.value || paused.value) stop()
    else void play(selected.value)
  }
  function save() {
    if (!access.canEdit) return
    try {
      localStorage.setItem(
        MUSIC_KEY,
        JSON.stringify({
          enabled: enabled.value,
          selected: selected.value,
          volume: volume.value,
          shuffle: shuffle.value,
          repeat: repeat.value,
        }),
      )
    } catch {
      notice.value = 'Music preferences could not be saved.'
    }
  }
  function setEnabled(value: boolean) {
    if (!access.canEdit) return
    enabled.value = value
    paused.value = false
    save()
    reconcile()
  }
  function setVolume(value: number) {
    if (!access.canEdit || !Number.isFinite(value)) return
    volume.value = Math.max(0, Math.min(1, value))
    audio.volume(volume.value)
    save()
  }
  function select(id: string) {
    if (!access.canEdit || !tracks.value.some((track) => track.id === id)) return
    stop(true)
    selected.value = id
    paused.value = false
    save()
    reconcile()
  }
  function step(direction: number) {
    const kind = currentTrack.value?.category ?? 'music'
    const list = tracks.value.filter((track) => (track.category ?? 'music') === kind)
    if (shuffle.value && list.length > 1) {
      const candidates = list.filter((track) => track.id !== selected.value)
      select(candidates[Math.floor(Math.random() * candidates.length)]!.id)
      return
    }
    select(
      list[
        (list.findIndex((track) => track.id === selected.value) + direction + list.length) %
          list.length
      ]!.id,
    )
  }
  function toggle() {
    if (!access.canEdit) return
    if (!enabled.value) setEnabled(true)
    else {
      paused.value = playing.value
      reconcile()
    }
  }
  function preview(id: string) {
    if (!access.canEdit) return
    if (previewing.value === id) {
      stop(true)
      reconcile()
    } else void play(id, true)
  }
  function endPreview() {
    if (previewing.value) {
      stop(true)
      reconcile()
    }
  }
  async function hydrate() {
    libraryReady.value = false
    stop(true)
    const ticket = ++libraryEpoch
    enabled.value = false
    selected.value = musicPresets[0]
    volume.value = 0.35
    shuffle.value = false
    repeat.value = true
    paused.value = false
    try {
      const value = JSON.parse(localStorage.getItem(MUSIC_KEY) ?? 'null')
      if (
        value &&
        typeof value.enabled === 'boolean' &&
        typeof value.selected === 'string' &&
        Number.isFinite(value.volume) &&
        value.volume >= 0 &&
        value.volume <= 1
      ) {
        enabled.value = value.enabled
        selected.value = value.selected
        volume.value = value.volume
        shuffle.value = value.shuffle === true
        repeat.value = value.repeat !== false
      }
      const loaded = await musicFiles('list')
      if (ticket !== libraryEpoch || !access.canEdit) return
      files.value = loaded
      if (!tracks.value.some((track) => track.id === selected.value))
        selected.value = musicPresets[0]
    } catch {
      if (ticket === libraryEpoch) notice.value = 'Music library is unavailable.'
    }
    if (ticket === libraryEpoch && access.canEdit && !closed) {
      libraryReady.value = true
    }
  }
  async function importFile(
    file: File,
    details?: { name: string; artist: string; artwork?: Blob; category: 'music' | 'atmosphere' },
  ) {
    if (!access.canEdit || busy.value) return
    if (!validMusicFile(file) || files.value.length >= 20) {
      notice.value = 'Choose playable audio up to 30 MB. Maximum 20 tracks.'
      return
    }
    busy.value = true
    const generation = access.generation
    const allowed = () => !closed && access.canEdit && access.generation === generation
    try {
      const buffer = await decodeSource(file)
      if (!allowed()) return
      const entry = {
        id: 'music:' + crypto.randomUUID(),
        name: file.name,
        ...(await musicMetadata(file).catch(() => ({}))),
        category: category.value,
        ...details,
        blob: file,
        duration: buffer.duration,
      }
      const loaded = await musicFiles('put', entry, allowed)
      if (allowed()) {
        files.value = loaded
        select(entry.id)
        return true
      }
    } catch {
      notice.value = 'Could not import music. Check the format, size and local storage.'
    } finally {
      busy.value = false
    }
  }
  function toggleShuffle() {
    if (!access.canEdit) return
    shuffle.value = !shuffle.value
    save()
  }
  function toggleRepeat() {
    if (!access.canEdit) return
    repeat.value = !repeat.value
    audio.repeat?.(repeat.value)
    save()
  }
  async function updateMetadata(id: string, name: string, artist: string, artwork?: Blob) {
    const file = files.value.find((item) => item.id === id)
    if (!file || !access.canEdit || busy.value || !name.trim()) return
    busy.value = true
    const generation = access.generation
    const allowed = () => !closed && access.canEdit && access.generation === generation
    try {
      const loaded = await musicFiles(
        'put',
        {
          ...file,
          name: name.trim().slice(0, 200),
          artist: artist.trim().slice(0, 200),
          artwork: artwork ?? file.artwork,
        },
        allowed,
      )
      if (allowed()) {
        files.value = loaded
        return true
      }
    } catch {
      notice.value = 'Music library is unavailable.'
    } finally {
      busy.value = false
    }
  }
  async function remove(id: string) {
    if (!access.canEdit || busy.value) return
    busy.value = true
    const generation = access.generation
    const allowed = () => !closed && access.canEdit && access.generation === generation
    if (selected.value === id) select(musicPresets[0])
    if (previewing.value === id) stop(true)
    try {
      const loaded = await musicFiles('delete', id, allowed)
      if (allowed()) files.value = loaded
    } catch {
      notice.value = 'Music library is unavailable.'
    } finally {
      busy.value = false
    }
  }
  watch(
    () => access.canEdit,
    (writable) => {
      if (writable) void hydrate()
      else {
        libraryEpoch++
        libraryReady.value = false
        stop(true)
      }
    },
    { immediate: true, flush: 'sync' },
  )
  watch(
    [active, () => timer.task?.id],
    () => {
      stop(true)
      paused.value = false
      reconcile()
    },
    { flush: 'sync' },
  )
  function visibility() {
    if (document.hidden) endPreview()
  }
  document.addEventListener('visibilitychange', visibility)
  onScopeDispose(() => {
    closed = true
    libraryEpoch++
    stop(true)
    audio.dispose()
    document.removeEventListener('visibilitychange', visibility)
  })
  return {
    shuffle,
    repeat,
    category,
    visibleTracks,
    currentTrack,
    toggleShuffle,
    toggleRepeat,
    updateMetadata,
    previewDraft: (blob: Blob) => {
      if (access.canEdit) return play('draft', true, blob)
    },
    position: () => audio.position(),
    enabled,
    selected,
    volume,
    files,
    tracks,
    title,
    focused,
    playing,
    previewing,
    paused,
    notice,
    busy,
    active,
    setEnabled,
    setVolume,
    select,
    step,
    toggle,
    preview,
    endPreview,
    importFile,
    remove,
  }
})
