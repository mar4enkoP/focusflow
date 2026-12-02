// Original procedural compositions. No third-party recordings or network resources.
export const musicPresets = ['Stillwater', 'Soft Orbit', 'Rainfall', 'Ocean'] as const
export function musicBuffer(context: AudioContext, name: string) {
  const rate = 22050
  const duration = 16
  const buffer = context.createBuffer(2, rate * duration, rate)
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch)
    let noise = 0
    for (let i = 0; i < data.length; i++) {
      const time = i / rate
      const edge = Math.min(1, time / 0.1, (duration - time) / 0.1)
      if (name === 'Rainfall' || name === 'Ocean') {
        noise = 0.96 * noise + 0.04 * (Math.random() * 2 - 1)
        data[i] =
          noise *
          (name === 'Ocean' ? 0.35 + 0.3 * Math.sin((time * Math.PI) / 4) ** 2 : 0.65) *
          edge
      } else {
        const notes =
          name === 'Soft Orbit' ? [220, 261.63, 329.63, 392] : [130.81, 196, 261.63, 329.63]
        const beat = time % 2
        const note = notes[Math.floor(time / 2) % notes.length]!
        const melody = Math.sin(time * note * 2 * Math.PI) * Math.sin((Math.PI * beat) / 2) ** 2
        const pad = notes.reduce((sum, hz) => sum + Math.sin(time * hz * Math.PI + ch * 0.2), 0) / 4
        data[i] = (melody * 0.12 + pad * 0.06) * edge
      }
    }
  }
  return buffer
}

export function createMusicAudio(onSuspended: () => void = () => {}) {
  let context: AudioContext | undefined
  let gain: GainNode | undefined
  let source: AudioBufferSourceNode | undefined
  let generation = 0
  let offset = 0
  let started = 0
  let current: AudioBuffer | undefined
  function stop(reset = false) {
    generation++
    if (source && context && current)
      offset = (offset + context.currentTime - started) % current.duration
    source?.stop()
    source?.disconnect()
    source = undefined
    if (reset) {
      offset = 0
      current = undefined
    }
  }
  async function play(
    id: string,
    blob: Blob | undefined,
    volume: number,
    loop = true,
    ended: () => void = () => {},
  ) {
    stop()
    const ticket = generation
    context ??= new AudioContext()
    context.onstatechange = () => {
      if (context && context.state !== 'running' && source) {
        stop()
        onSuspended()
      }
    }
    gain ??= context.createGain()
    gain.disconnect()
    gain.connect(context.destination)
    // Resume is invoked synchronously in the user gesture, before file decoding.
    const resumed = context.resume()
    let timeout: ReturnType<typeof setTimeout> | undefined
    try {
      await Promise.race([
        resumed,
        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => reject(new Error('Audio blocked')), 1500)
        }),
      ])
    } finally {
      clearTimeout(timeout)
    }
    if (ticket !== generation) return false
    const buffer =
      current ??
      (blob ? await context.decodeAudioData(await blob.arrayBuffer()) : musicBuffer(context, id))
    if (ticket !== generation) return false
    if (buffer.length * buffer.numberOfChannels * 4 > 128 * 1024 * 1024)
      throw new Error('Audio too large')
    current = buffer
    source = context.createBufferSource()
    source.buffer = buffer
    source.loop = loop
    source.onended = () => {
      if (ticket === generation) {
        source?.disconnect()
        source = undefined
        offset = 0
        ended()
      }
    }
    source.connect(gain)
    gain.gain.setValueAtTime(volume, context.currentTime)
    source.start(0, offset)
    started = context.currentTime
    return true
  }
  function repeat(value: boolean) {
    if (source) source.loop = value
  }
  function volume(value: number) {
    if (gain && context) gain.gain.setTargetAtTime(value, context.currentTime, 0.04)
  }
  function dispose() {
    stop(true)
    gain?.disconnect()
    void context?.close().catch(() => {})
    context = undefined
  }
  function position() {
    const duration = current?.duration ?? 0
    return {
      duration,
      elapsed: duration
        ? (offset + (source && context ? context.currentTime - started : 0)) % duration
        : 0,
    }
  }
  return { play, stop, volume, repeat, dispose, position }
}
