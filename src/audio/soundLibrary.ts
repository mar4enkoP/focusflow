import type { AudibleMode } from './notificationAudio'

export const SOUND_SETTINGS_KEY = 'focusflow.sounds.v1'
export const builtInSounds = {
  chime: ['Crystal', 'Dewdrop', 'Bloom', 'Pebble'],
  alarm: ['Daybreak', 'Drift', 'Aurora', 'Harbor'],
} as const
export interface SoundSettings {
  volume: number
  chime: string
  alarm: string
  lastMode?: AudibleMode
}
export const defaultSoundSettings = (): SoundSettings => ({
  volume: 0.65,
  chime: 'Crystal',
  alarm: 'Daybreak',
})
export function validSoundSettings(value: unknown): value is SoundSettings {
  const v = value as SoundSettings | null
  return (
    !!v &&
    (v.lastMode === undefined || v.lastMode === 'chime' || v.lastMode === 'alarm') &&
    typeof v.volume === 'number' &&
    Number.isFinite(v.volume) &&
    v.volume >= 0 &&
    v.volume <= 1 &&
    (['chime', 'alarm'] as const).every(
      (mode) =>
        typeof v[mode] === 'string' &&
        (builtInSounds[mode].some((name) => name === v[mode]) ||
          /^custom:[\w-]{1,80}$/.test(v[mode])),
    )
  )
}
export function soundIndex(mode: AudibleMode, id: string) {
  return Math.max(
    0,
    builtInSounds[mode].findIndex((name) => name === id),
  )
}
export interface CustomSound {
  id: string
  name: string
  blob: Blob
  duration: number
}
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024
export function validAudioFile(file: File) {
  return file.size > 0 && file.size <= MAX_AUDIO_BYTES
}

// Files never leave this origin. Open per operation so upgrades and closed tabs
// cannot retain a database connection. Resolve writes only after commit.
export function soundFiles(action: 'list'): Promise<CustomSound[]>
export function soundFiles(
  action: 'put',
  value: CustomSound,
  allowed: () => boolean,
): Promise<CustomSound[]>
export function soundFiles(
  action: 'delete',
  value: string,
  allowed: () => boolean,
): Promise<CustomSound[]>
export function soundFiles(
  action: 'list' | 'put' | 'delete',
  value?: CustomSound | string,
  allowed = () => true,
): Promise<CustomSound[]> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('focusflow-audio', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('sounds', { keyPath: 'id' })
    request.onerror = () => reject(request.error)
    let blocked = false
    request.onblocked = () => {
      blocked = true
      reject(new Error('Audio storage blocked'))
    }
    request.onsuccess = () => {
      const db = request.result
      if (blocked || !allowed()) {
        db.close()
        reject(new Error('Workspace ownership lost'))
        return
      }
      try {
        const tx = db.transaction('sounds', action === 'list' ? 'readonly' : 'readwrite')
        const store = tx.objectStore('sounds')
        let result: CustomSound[] = []
        function readAll() {
          const all = store.getAll()
          all.onsuccess = () => {
            if (!allowed()) tx.abort()
            else result = all.result as CustomSound[]
          }
        }
        if (action === 'put') {
          const count = store.count()
          count.onsuccess = () => {
            if (count.result >= 20 || !allowed()) {
              tx.abort()
              return
            }
            store.put(value)
            readAll()
          }
        } else {
          if (action === 'delete') store.delete(value as string)
          readAll()
        }
        tx.oncomplete = () => {
          db.close()
          resolve(result)
        }
        tx.onabort = tx.onerror = () => {
          db.close()
          reject(tx.error)
        }
      } catch (error) {
        db.close()
        reject(error)
      }
    }
  })
}
