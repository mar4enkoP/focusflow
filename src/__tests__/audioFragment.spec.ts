import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fragment, wav, waveform } from '@/audio/audioFragment'

class BufferMock {
  readonly numberOfChannels: number
  readonly sampleRate: number
  readonly length: number
  readonly duration: number
  private channels: Float32Array[]
  constructor(options: AudioBufferOptions) {
    this.numberOfChannels = options.numberOfChannels ?? 1
    this.length = options.length
    this.sampleRate = options.sampleRate
    this.duration = this.length / this.sampleRate
    this.channels = Array.from(
      { length: this.numberOfChannels },
      () => new Float32Array(this.length),
    )
  }
  getChannelData(channel: number) {
    return this.channels[channel]!
  }
}
beforeEach(() => vi.stubGlobal('AudioBuffer', BufferMock))
afterEach(() => vi.unstubAllGlobals())
function source() {
  const buffer = new AudioBuffer({ numberOfChannels: 2, sampleRate: 1000, length: 60000 })
  buffer.getChannelData(0).fill(0.25)
  buffer.getChannelData(1).fill(-0.5)
  return buffer
}
describe('processed audio fragments', () => {
  it('selects a fragment beyond the first thirty seconds with a silent final sample', () => {
    const input = source()
    input.getChannelData(0)[40000] = 0.125
    const result = fragment(input, 40, 45, 5, false)
    expect(result.duration).toBe(5)
    expect(result.getChannelData(0)[0]).toBe(0.125)
    expect(result.getChannelData(1)[0]).toBe(-0.5)
    expect(result.getChannelData(0)[result.length - 1]).toBe(0)
  })
  it('normalizes both channels with one gain and preserves stereo balance without clipping', () => {
    const result = fragment(source(), 12, 42, 30, true)
    expect(result.getChannelData(0)[0]).toBeCloseTo(0.475)
    expect(result.getChannelData(1)[0]).toBeCloseTo(-0.95)
    expect(Math.max(...result.getChannelData(0))).toBeLessThan(1)
  })
  it('rejects invalid and over-limit ranges, without restricting total source duration', () => {
    const buffer = source()
    for (const [start, end] of [
      [0, 6],
      [5, 5],
      [-1, 3],
      [59, 61],
      [NaN, 4],
    ])
      expect(() => fragment(buffer, start!, end!, 5, false)).toThrow('range')
    expect(fragment(buffer, 50, 50.005, 5, true).length).toBe(5)
  })
  it('encodes the processed samples as portable WAV and produces finite silent waveforms', async () => {
    const silent = new AudioBuffer({ numberOfChannels: 1, sampleRate: 1000, length: 100 })
    expect(waveform(silent, 20)).toEqual(Array.from({ length: 20 }, () => 0))
    const blob = wav(fragment(silent, 0, 0.1, 5, true))
    expect(blob.type).toBe('audio/wav')
    expect(blob.size).toBe(44 + 100 * 2)
  })
})
