// Bounded ID3v2.3/2.4 reader; unsupported metadata never prevents audio import.
export async function musicMetadata(
  file: Blob,
): Promise<{ name?: string; artist?: string; artwork?: Blob }> {
  const bytes = new Uint8Array(await file.slice(0, 2 * 1024 * 1024).arrayBuffer())
  const result: { name?: string; artist?: string; artwork?: Blob } = {}
  const ascii = (start: number, end: number) => new TextDecoder().decode(bytes.slice(start, end))
  const size = (at: number, sync: boolean) =>
    Array.from(bytes.slice(at, at + 4)).reduce(
      (n, b) => n * (sync ? 128 : 256) + (sync ? b & 127 : b),
      0,
    )
  if (ascii(0, 3) !== 'ID3' || ![3, 4].includes(bytes[3]!) || bytes[5]! & 0xc0) return result
  const end = Math.min(bytes.length, 10 + size(6, true))
  for (let at = 10; at + 10 <= end;) {
    const id = ascii(at, at + 4)
    const length = size(at + 4, bytes[3] === 4)
    const start = at + 10
    if (!length || start + length > end) break
    if (bytes[at + 8] === 0 && bytes[at + 9] === 0) {
      const encoding = bytes[start]
      if (id === 'TIT2' || id === 'TPE1') {
        const text = new TextDecoder(
          encoding === 1
            ? 'utf-16'
            : encoding === 2
              ? 'utf-16be'
              : encoding === 3
                ? 'utf-8'
                : 'windows-1252',
        )
          .decode(bytes.slice(start + 1, start + length))
          .split('\0')
          .join('')
          .trim()
          .slice(0, 200)
        if (text) result[id === 'TIT2' ? 'name' : 'artist'] = text
      }
      if (id === 'APIC') {
        let cursor = start + 1
        while (cursor < start + length && bytes[cursor]) cursor++
        const mime = ascii(start + 1, cursor)
        cursor += 2 // MIME terminator and picture type
        const width = encoding === 1 || encoding === 2 ? 2 : 1
        while (cursor + width <= start + length) {
          const empty = bytes[cursor] === 0 && (width === 1 || bytes[cursor + 1] === 0)
          cursor += width
          if (empty) break
        }
        if (['image/jpeg', 'image/png'].includes(mime) && cursor < start + length)
          result.artwork = new Blob([bytes.slice(cursor, start + length)], { type: mime })
      }
    }
    at = start + length
  }
  return result
}
