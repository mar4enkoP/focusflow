export interface MusicFile {
  artist?: string
  artwork?: Blob
  category?: 'music' | 'atmosphere'
  id: string
  name: string
  blob: Blob
  duration: number
}
export const MAX_MUSIC_BYTES = 30 * 1024 * 1024
export function validMusicFile(file: File) {
  return file.size > 0 && file.size <= MAX_MUSIC_BYTES
}

// Files never leave this origin. Open per operation so upgrades and closed tabs
// cannot retain a database connection. Resolve writes only after commit.
export function musicFiles(action: 'list'): Promise<MusicFile[]>
export function musicFiles(
  action: 'put',
  value: MusicFile,
  allowed: () => boolean,
): Promise<MusicFile[]>
export function musicFiles(
  action: 'delete',
  value: string,
  allowed: () => boolean,
): Promise<MusicFile[]>
export async function musicFiles(
  action: 'list' | 'put' | 'delete',
  value?: MusicFile | string,
  allowed = () => true,
): Promise<MusicFile[]> {
  // Store bytes rather than file-backed Blob handles: WebKit can reject those
  // during IndexedDB serialization after the file picker has been cleared.
  const stored =
    action === 'put' && typeof value === 'object'
      ? {
          ...value,
          blob: await value.blob.arrayBuffer(),
          artwork: value.artwork ? await value.artwork.arrayBuffer() : undefined,
        }
      : value
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('focusflow-music', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('tracks', { keyPath: 'id' })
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
        const tx = db.transaction('tracks', action === 'list' ? 'readonly' : 'readwrite')
        const store = tx.objectStore('tracks')
        let result: MusicFile[] = []
        function readAll() {
          const all = store.getAll()
          all.onsuccess = () => {
            if (!allowed()) tx.abort()
            else
              result = (
                all.result as (Omit<MusicFile, 'blob' | 'artwork'> & {
                  blob: Blob | ArrayBuffer
                  artwork?: Blob | ArrayBuffer
                })[]
              ).map((item) => ({
                ...item,
                artwork:
                  item.artwork instanceof ArrayBuffer ? new Blob([item.artwork]) : item.artwork,
                blob: item.blob instanceof Blob ? item.blob : new Blob([item.blob]),
              }))
          }
        }
        if (action === 'put') {
          const count = store.count()
          count.onsuccess = () => {
            if (!allowed()) {
              tx.abort()
              return
            }
            const existing = store.get((value as MusicFile).id)
            existing.onsuccess = () => {
              if (!allowed() || (count.result >= 20 && !existing.result)) {
                tx.abort()
                return
              }
              store.put(stored)
              readAll()
            }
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
