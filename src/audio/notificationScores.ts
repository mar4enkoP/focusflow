import type { AudibleMode } from './notificationAudio'
export interface SoundNote {
  at: number
  frequency: number
  length: number
  wave: OscillatorType
  gain: number
  attack: number
  endFrequency?: number
}
const note = (
  at: number,
  frequency: number,
  length: number,
  wave: OscillatorType = 'sine',
  gain = 0.06,
  attack = 0.015,
  endFrequency?: number,
): SoundNote => ({ at, frequency, length, wave, gain, attack, endFrequency })

// Original arrangements. Identity comes from rhythm, envelopes and timbre, not
// just transposing one phrase. IDs in soundLibrary stay stable for saved choices.
export function notificationScore(mode: AudibleMode, variant: number): SoundNote[] {
  if (mode === 'chime') {
    switch (variant) {
      case 1: // Dewdrop: two rounded, descending water-like tones.
        return [
          note(0, 1046.5, 0.55, 'sine', 0.09, 0.008, 523.25),
          note(0.65, 783.99, 0.85, 'sine', 0.07, 0.008, 392),
        ]
      case 2: // Bloom: one slowly opening major chord.
        return [523.25, 659.25, 783.99].map((hz, i) =>
          note(i * 0.07, hz, 2.2, 'triangle', 0.035, 0.35),
        )
      case 3: // Pebble: dry wooden double-tap, with a low resonant tail.
        return [
          note(0, 349.23, 0.23, 'triangle', 0.12, 0.004, 293.66),
          note(0.32, 261.63, 0.85, 'triangle', 0.1, 0.004, 220),
        ]
      default: // Crystal: bright bell strikes with quiet inharmonic partials.
        return [659.25, 880, 1108.73].flatMap((hz, i) => [
          note(i * 0.22, hz, 1.65),
          note(i * 0.22, hz * 2.76, 0.75, 'sine', 0.012, 0.004),
        ])
    }
  }
  if (variant === 3) {
    // Harbor: low, spacious paired bells answering a falling motif.
    return Array.from({ length: 5 }, (_, bar) => [
      note(bar * 4.5, 261.63, 2.4, 'sine', 0.07, 0.008),
      note(bar * 4.5, 261.63 * 2.76, 0.7, 'sine', 0.012, 0.004),
      note(bar * 4.5 + 0.75, 392, 1.8, 'sine', 0.05, 0.008),
      note(bar * 4.5 + 2.25, bar % 2 ? 293.66 : 329.63, 1.25, 'triangle', 0.035, 0.012),
    ]).flat()
  }
  if (variant === 1) {
    // Drift: spacious, evolving pads with no repeating pulse.
    const chords = [
      [440, 523.25, 659.25],
      [392, 493.88, 587.33],
      [349.23, 440, 523.25],
      [392, 523.25, 659.25],
    ]
    return chords.flatMap((chord, bar) =>
      chord.flatMap((hz) => [
        note(bar * 5, hz, 4.7, 'sine', 0.028, 0.8),
        note(bar * 5 + 0.15, hz / 2, 4.4, 'triangle', 0.012, 0.9),
      ]),
    )
  }
  if (variant === 2) {
    // Aurora: a light, syncopated descending/ascending arpeggio.
    const phrase = [880, 659.25, 783.99, 523.25, 587.33, 783.99]
    return Array.from({ length: 8 }, (_, bar) =>
      phrase.map((hz, i) =>
        note(
          bar * 3 + [0, 0.3, 0.9, 1.2, 1.8, 2.1][i]!,
          bar % 2 ? hz * 0.75 : hz,
          0.6,
          'sine',
          0.055,
          0.06,
        ),
      ),
    ).flat()
  }
  // Daybreak: gently plucked call-and-response, alternating two melodic phrases.
  return Array.from({ length: 8 }, (_, bar) =>
    (bar % 2 ? [783.99, 659.25, 587.33, 523.25] : [523.25, 659.25, 783.99, 1046.5]).map((hz, i) =>
      note(bar * 3 + [0, 0.4, 0.8, 1.6][i]!, hz, 0.85, 'triangle', 0.065, 0.008),
    ),
  ).flat()
}
