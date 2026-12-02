import { expect, it } from 'vitest'
import { musicMetadata } from '@/audio/musicMetadata'
function blob(bytes: Uint8Array) {
  return { slice: () => ({ arrayBuffer: async () => bytes.buffer }) } as unknown as Blob
}
it('ignores files without supported tags', async () => {
  expect(await musicMetadata(blob(new Uint8Array(20)))).toEqual({})
})
it('reads bounded ID3 title text', async () => {
  const bytes = new Uint8Array(26)
  bytes.set(new TextEncoder().encode('ID3'))
  bytes[3] = 3
  bytes[9] = 16
  bytes.set(new TextEncoder().encode('TIT2'), 10)
  bytes[17] = 6
  bytes[20] = 3
  bytes.set(new TextEncoder().encode('Study'), 21)
  expect(await musicMetadata(blob(bytes))).toEqual({ name: 'Study' })
  bytes[17] = 100
  expect(await musicMetadata(blob(bytes))).toEqual({})
})
