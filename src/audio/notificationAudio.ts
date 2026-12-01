import { notificationScore } from './notificationScores'
export type NotificationMode = 'silent' | 'chime' | 'alarm'
export type AudibleMode = Exclude<NotificationMode, 'silent'>
export const NOTIFICATION_KEY = 'focusflow.notifications.v1'
export function isNotificationMode(value: unknown): value is NotificationMode {
  return value === 'silent' || value === 'chime' || value === 'alarm'
}

// Local synthesis and decoded user files share one bounded player. No network or music state.
export function createNotificationAudio(
  changed: (mode: AudibleMode | undefined) => void,
  failed: (reason: 'blocked' | 'failed' | 'unavailable') => void,
  createContext: () => AudioContext = () => new AudioContext(),
) {
  let context: AudioContext | undefined
  let voices: Array<{ oscillator: OscillatorNode | AudioBufferSourceNode; gain: GainNode }> = []
  let limit: ReturnType<typeof setTimeout> | undefined
  let generation = 0
  let disposed = false
  let output: GainNode | undefined
  let volume = 0.65
  let unlocked = false

  function stop() {
    generation += 1
    clearTimeout(limit)
    limit = undefined
    for (const { oscillator, gain } of voices) {
      oscillator.onended = null
      try {
        oscillator.stop()
      } catch {
        /* Already ended or not started. */
      }
      oscillator.disconnect()
      gain.disconnect()
    }
    voices = []
    output?.disconnect()
    output = undefined
    changed(undefined)
  }

  // Called in a user gesture only. Unlocking never queues or replays a notification.
  async function unlock() {
    if (disposed) return
    let opening = context
    try {
      if (!context || context.state === 'closed') {
        context = createContext()
        context.onstatechange = () => {
          if (context?.state !== 'running' && voices.length) stop()
        }
      }
      opening = context
      if (context.state !== 'running') await context.resume()
      if (context === opening && context.state === 'running') unlocked = true
    } catch {
      if (!disposed && context === opening) failed(context ? 'blocked' : 'unavailable')
    }
  }

  function setVolume(value: number) {
    volume = Math.max(0, Math.min(1, value))
    if (output && context) output.gain.setTargetAtTime(volume, context.currentTime, 0.02)
  }

  async function decode(blob: Blob) {
    const decoder = new OfflineAudioContext(2, 1, 44100)
    const decoded = await decoder.decodeAudioData(await blob.arrayBuffer())
    if (decoded.duration <= 30) return decoded
    // Keep only the usable beginning in memory; the original compressed file
    // remains local in IndexedDB and is bounded by the import size limit.
    const clipped = decoder.createBuffer(
      decoded.numberOfChannels,
      Math.floor(decoded.sampleRate * 30),
      decoded.sampleRate,
    )
    for (let channel = 0; channel < decoded.numberOfChannels; channel++)
      clipped.copyToChannel(decoded.getChannelData(channel).subarray(0, clipped.length), channel)
    return clipped
  }

  function play(mode: AudibleMode, variant = 0, buffer?: AudioBuffer) {
    stop()
    if (disposed) return
    // Browsers may suspend an idle, previously unlocked context. Resume only
    // that context, with a short deadline and a cancellation token. Never queue
    // an untrusted autoplay request until some future user interaction.
    if (!context || context.state !== 'running') {
      if (!context || !unlocked || context.state === 'closed') {
        failed('blocked')
        return
      }
      const ticket = generation
      const resuming = context
      const requestedAt = Date.now()
      limit = setTimeout(() => {
        if (ticket !== generation) return
        stop()
        failed('blocked')
      }, 1000)
      try {
        void resuming
          .resume()
          .then(() => {
            if (ticket !== generation || disposed || context !== resuming) return
            if (
              resuming.state !== 'running' ||
              Date.now() < requestedAt ||
              Date.now() - requestedAt >= 1000
            ) {
              stop()
              failed('blocked')
              return
            }
            play(mode, variant, buffer)
          })
          .catch(() => {
            if (ticket !== generation) return
            stop()
            failed('blocked')
          })
      } catch {
        stop()
        failed('blocked')
      }
      return
    }
    const current = generation
    try {
      const start = context.currentTime + 0.02
      output = context.createGain()
      output.gain.setValueAtTime(volume, context.currentTime)
      output.connect(context.destination)
      if (buffer) {
        const source = context.createBufferSource()
        const gain = context.createGain()
        voices.push({ oscillator: source, gain })
        const length = Math.min(buffer.duration, mode === 'chime' ? 5 : 30)
        source.buffer = buffer
        source.connect(gain)
        gain.connect(output)
        gain.gain.setValueAtTime(0, start)
        gain.gain.linearRampToValueAtTime(0.7, start + Math.min(0.02, length / 4))
        gain.gain.setValueAtTime(
          0.7,
          start + Math.max(Math.min(0.02, length / 4), length - Math.min(0.12, length / 2)),
        )
        gain.gain.linearRampToValueAtTime(0, start + length)
        source.onended = () => {
          if (current === generation) stop()
        }
        source.start(start)
        source.stop(start + length)
        changed(mode)
        limit = setTimeout(
          () => {
            if (current === generation) stop()
          },
          length * 1000 + 100,
        )
        return
      }
      const notes = notificationScore(mode, variant)
      const duration = Math.max(...notes.map((n) => n.at + n.length))
      let remaining = notes.length
      for (const {
        at: offset,
        frequency,
        length,
        wave,
        gain: peak,
        attack,
        endFrequency,
      } of notes) {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        voices.push({ oscillator, gain })
        oscillator.type = wave
        oscillator.frequency.setValueAtTime(frequency, start + offset)
        if (endFrequency !== undefined)
          oscillator.frequency.exponentialRampToValueAtTime(
            endFrequency,
            start + offset + length * 0.8,
          )
        gain.gain.setValueAtTime(0, start + offset)
        gain.gain.linearRampToValueAtTime(peak, start + offset + attack)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + length - 0.03)
        gain.gain.linearRampToValueAtTime(0, start + offset + length)
        oscillator.connect(gain)
        gain.connect(output)
        oscillator.onended = () => {
          if (current === generation && --remaining === 0) stop()
        }
        oscillator.start(start + offset)
        oscillator.stop(start + offset + length)
      }
      changed(mode)
      // A second bound in wall time; scheduled node stops are the primary bound.
      limit = setTimeout(
        () => {
          if (current === generation) stop()
        },
        duration * 1000 + 100,
      )
    } catch {
      stop()
      failed('failed')
    }
  }

  function release() {
    stop()
    const previous = context
    context = undefined
    unlocked = false
    if (previous) {
      previous.onstatechange = null
      try {
        void previous.close().catch(() => {
          /* Cleanup must not affect the workspace. */
        })
      } catch {
        /* The device may already have been released. */
      }
    }
  }

  function dispose() {
    disposed = true
    release()
  }
  return { unlock, play, stop, release, dispose, decode, setVolume }
}
