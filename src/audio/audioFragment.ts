// Browser decoding is the format authority; filenames and MIME labels are hints only.
export async function decodeSource(file: Blob) {
  const context = new OfflineAudioContext(2, 1, 44100)
  const buffer = await context.decodeAudioData(await file.arrayBuffer())
  if (!Number.isFinite(buffer.duration) || buffer.duration <= 0) throw new Error('decode')
  if (buffer.length * buffer.numberOfChannels * 4 > 128 * 1024 * 1024) throw new Error('memory')
  return buffer
}

export function fragment(
  source: AudioBuffer,
  start: number,
  end: number,
  limit: number,
  normalize: boolean,
) {
  if (
    ![start, end, limit].every(Number.isFinite) ||
    start < 0 ||
    end > source.duration ||
    end <= start ||
    end - start > limit + 0.001
  )
    throw new Error('range')
  const first = Math.floor(start * source.sampleRate)
  const length = Math.min(
    source.length - first,
    Math.max(1, Math.floor((end - start) * source.sampleRate)),
  )
  const channels = Math.min(2, source.numberOfChannels)
  const output = new AudioBuffer({
    length,
    numberOfChannels: channels,
    sampleRate: source.sampleRate,
  })
  let peak = 0
  for (let channel = 0; channel < channels; channel++) {
    const samples = source.getChannelData(channel).subarray(first, first + length)
    for (const sample of samples)
      peak = Math.max(peak, Math.abs(Number.isFinite(sample) ? sample : 0))
  }
  const gain = peak > 0 ? (normalize ? 0.95 / peak : Math.min(1, 1 / peak)) : 1
  const fade = Math.max(1, Math.min(length, Math.round(source.sampleRate * 0.025)))
  for (let channel = 0; channel < channels; channel++) {
    const input = source.getChannelData(channel)
    const samples = output.getChannelData(channel)
    for (let i = 0; i < length; i++) {
      const sample = input[first + i]!
      samples[i] =
        (Number.isFinite(sample) ? sample : 0) * gain * Math.min(1, (length - 1 - i) / fade)
    }
  }
  return output
}

// A portable PCM WAV persists the actual edited audio, not a transient URL/range.
export function wav(buffer: AudioBuffer): Blob {
  const channels = buffer.numberOfChannels
  const bytes = new ArrayBuffer(44 + buffer.length * channels * 2)
  const view = new DataView(bytes)
  function text(at: number, value: string) {
    for (let i = 0; i < value.length; i++) view.setUint8(at + i, value.charCodeAt(i))
  }
  text(0, 'RIFF')
  view.setUint32(4, bytes.byteLength - 8, true)
  text(8, 'WAVE')
  text(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, channels, true)
  view.setUint32(24, buffer.sampleRate, true)
  view.setUint32(28, buffer.sampleRate * channels * 2, true)
  view.setUint16(32, channels * 2, true)
  view.setUint16(34, 16, true)
  text(36, 'data')
  view.setUint32(40, bytes.byteLength - 44, true)
  const samples = Array.from({ length: channels }, (_, ch) => buffer.getChannelData(ch))
  for (let i = 0; i < buffer.length; i++)
    for (let ch = 0; ch < channels; ch++) {
      const sample = Math.max(-1, Math.min(1, samples[ch]![i]!))
      view.setInt16(
        44 + (i * channels + ch) * 2,
        Math.round(sample * (sample < 0 ? 32768 : 32767)),
        true,
      )
    }
  return new Blob([bytes], { type: 'audio/wav' })
}

export function waveform(buffer: AudioBuffer, count = 160) {
  const peaks = Array.from({ length: count }, () => 0)
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch)
    for (let i = 0; i < data.length; i++) {
      const bin = Math.min(count - 1, Math.floor((i * count) / data.length))
      peaks[bin] = Math.max(peaks[bin]!, Number.isFinite(data[i]) ? Math.abs(data[i]!) : 0)
    }
  }
  const peak = Math.max(...peaks, 0.001)
  return peaks.map((value) => value / peak)
}
