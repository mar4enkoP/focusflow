import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { disposePinia } from 'pinia'
import { createOwnedPinia } from './workspaceTestUtils'
import { installPersistence } from '@/persistence'
import { installTimerNotifications } from '@/timerNotifications'
import { useTimerPulse } from '@/composables/useTimerPulse'
import { useTimerStore } from '@/stores/timer'
import { useTasksStore } from '@/stores/tasks'
import { useNotificationsStore } from '@/stores/notifications'
import { useWorkspaceAccessStore } from '@/stores/workspaceAccess'
import FocusTimer from '@/components/FocusTimer.vue'
import { notificationScore } from '@/audio/notificationScores'
import { createNotificationAudio } from '@/audio/notificationAudio'

function environment() {
  const nodes: Array<ReturnType<typeof oscillator>> = []
  function oscillator() {
    return {
      type: 'sine',
      frequency: {
        setValueAtTime: vi.fn<AudioParam['setValueAtTime']>(),
        exponentialRampToValueAtTime: vi.fn<AudioParam['exponentialRampToValueAtTime']>(),
      },
      onended: null as OscillatorNode['onended'],
      connect: vi.fn<OscillatorNode['connect']>(),
      disconnect: vi.fn<OscillatorNode['disconnect']>(),
      start: vi.fn<OscillatorNode['start']>(),
      stop: vi.fn<OscillatorNode['stop']>(),
    }
  }
  const context = {
    currentTime: 0,
    state: 'running' as AudioContextState,
    destination: {},
    onstatechange: null as AudioContext['onstatechange'],
    resume: vi.fn<AudioContext['resume']>().mockResolvedValue(undefined),
    close: vi.fn<AudioContext['close']>().mockResolvedValue(undefined),
    createBufferSource: vi.fn<AudioContext['createBufferSource']>(
      () => ({ ...oscillator(), buffer: null }) as unknown as AudioBufferSourceNode,
    ),
    createOscillator: vi.fn<AudioContext['createOscillator']>(() => {
      const node = oscillator()
      nodes.push(node)
      return node as unknown as OscillatorNode
    }),
    createGain: vi.fn<AudioContext['createGain']>(
      () =>
        ({
          gain: {
            setValueAtTime: vi.fn<AudioParam['setValueAtTime']>(),
            setTargetAtTime: vi.fn<AudioParam['setTargetAtTime']>(),
            linearRampToValueAtTime: vi.fn<AudioParam['linearRampToValueAtTime']>(),
            exponentialRampToValueAtTime: vi.fn<AudioParam['exponentialRampToValueAtTime']>(),
          },
          connect: vi.fn<GainNode['connect']>(),
          disconnect: vi.fn<GainNode['disconnect']>(),
        }) as unknown as GainNode,
    ),
  }
  const changed = vi.fn<Parameters<typeof createNotificationAudio>[0]>()
  const failed = vi.fn<Parameters<typeof createNotificationAudio>[1]>()
  const factory = vi.fn<() => AudioContext>(() => context as unknown as AudioContext)
  const audio = createNotificationAudio(changed, failed, factory)
  return { audio, changed, failed, factory, context, nodes }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
describe('notification synthesizer', () => {
  it.each([
    ['chime', 6, 3, 0],
    ['chime', 2, 3, 1],
    ['chime', 3, 3, 2],
    ['chime', 2, 3, 3],
    ['alarm', 32, 30, 0],
    ['alarm', 24, 30, 1],
    ['alarm', 48, 30, 2],
    ['alarm', 20, 30, 3],
  ] as const)(
    'schedules a finite %s with bounded duration',
    async (mode, count, bound, variant) => {
      vi.useFakeTimers()
      const { audio, nodes, changed, failed } = environment()
      await audio.unlock()
      audio.play(mode, variant)
      expect(nodes).toHaveLength(count)
      expect(Math.max(...nodes.map((node) => node.stop.mock.calls[0]![0]!))).toBeLessThan(bound)
      expect(changed).toHaveBeenLastCalledWith(mode)
      vi.advanceTimersByTime(bound * 1000)
      expect(changed).toHaveBeenLastCalledWith(undefined)
      expect(nodes.every((node) => node.disconnect.mock.calls.length > 0)).toBe(true)
      expect(failed).not.toHaveBeenCalled()
      audio.dispose()
    },
  )

  it('does not queue blocked expiry for a later unlock', async () => {
    const { audio, nodes, factory, context, failed } = environment()
    audio.play('alarm')
    expect(factory).not.toHaveBeenCalled()
    expect(failed).toHaveBeenCalledWith('blocked')
    context.state = 'suspended'
    context.resume.mockRejectedValueOnce(new Error('autoplay'))
    await audio.unlock()
    expect(failed).toHaveBeenLastCalledWith('blocked')
    context.state = 'running'
    await audio.unlock()
    expect(nodes).toHaveLength(0)
    audio.dispose()
  })

  it('manual stop cancels every scheduled voice, including future alarm notes', async () => {
    const { audio, nodes, changed } = environment()
    await audio.unlock()
    audio.play('alarm')
    audio.stop()
    expect(nodes.every((node) => node.stop.mock.calls.length === 2)).toBe(true)
    expect(nodes.every((node) => node.onended === null)).toBe(true)
    expect(changed).toHaveBeenLastCalledWith(undefined)
    audio.dispose()
  })

  it('cleans up partial scheduling failures without throwing', async () => {
    const { audio, nodes, context, failed, changed } = environment()
    await audio.unlock()
    context.createOscillator.mockImplementationOnce(() => {
      throw new Error('device lost')
    })
    expect(() => audio.play('chime')).not.toThrow()
    expect(nodes).toHaveLength(0)
    expect(failed).toHaveBeenLastCalledWith('failed')
    expect(changed).toHaveBeenLastCalledWith(undefined)
    audio.dispose()
  })

  it('cancels scheduled audio when the context is suspended, without replay on resume', async () => {
    const { audio, context, nodes, changed } = environment()
    await audio.unlock()
    audio.play('alarm')
    context.state = 'suspended'
    context.onstatechange?.call(context as unknown as AudioContext, new Event('statechange'))
    expect(changed).toHaveBeenLastCalledWith(undefined)
    context.state = 'running'
    await audio.unlock()
    expect(nodes).toHaveLength(32)
    expect(nodes.every((node) => node.disconnect.mock.calls.length > 0)).toBe(true)
    audio.dispose()
  })

  it('reports an unavailable audio device without throwing', async () => {
    const { audio, factory, failed } = environment()
    factory.mockImplementation(() => {
      throw new Error('unsupported')
    })
    await audio.unlock()
    expect(failed).toHaveBeenCalledWith('unavailable')
    audio.dispose()
  })

  it('releases the audio device on workspace teardown and allows a fresh unlock', async () => {
    const { audio, factory, context, changed } = environment()
    await audio.unlock()
    audio.play('alarm')
    audio.release()
    expect(context.close).toHaveBeenCalledTimes(1)
    expect(context.onstatechange).toBeNull()
    expect(changed).toHaveBeenLastCalledWith(undefined)
    await audio.unlock()
    expect(factory).toHaveBeenCalledTimes(2)
    audio.dispose()
  })
  it.each(['chime', 'alarm'] as const)(
    'bounds custom %s playback and cancels all nodes on stop',
    async (mode) => {
      vi.useFakeTimers()
      const { audio, context, changed } = environment()
      await audio.unlock()
      audio.play(mode, 0, { duration: 45 } as AudioBuffer)
      const node = context.createBufferSource.mock.results[0]!.value
      const bound = mode === 'chime' ? 5 : 30
      expect(node.stop).toHaveBeenCalledWith(bound + 0.02)
      audio.setVolume(0.25)
      const output = context.createGain.mock.results[0]!.value
      expect(output.gain.setTargetAtTime).toHaveBeenCalledWith(0.25, 0, 0.02)
      vi.advanceTimersByTime(bound * 1000 + 101)
      expect(changed).toHaveBeenLastCalledWith(undefined)
      expect(node.disconnect).toHaveBeenCalled()
      audio.dispose()
    },
  )

  it('resumes a previously unlocked context at expiry, but never after a cancelled request', async () => {
    vi.useFakeTimers()
    const { audio, context, nodes } = environment()
    await audio.unlock()
    context.state = 'suspended'
    let resume: (() => void) | undefined
    context.resume.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resume = resolve
        }),
    )
    audio.play('alarm', 2)
    audio.stop()
    context.state = 'running'
    resume?.()
    await Promise.resolve()
    expect(nodes).toHaveLength(0)
    context.state = 'suspended'
    audio.play('chime', 1)
    context.state = 'running'
    resume?.()
    await Promise.resolve()
    expect(nodes).toHaveLength(2)
    expect(nodes[0]!.frequency.setValueAtTime).toHaveBeenCalledWith(1046.5, 0.02)
    audio.dispose()
  })

  it('drops a resume that resolves after the short expiry window', async () => {
    vi.useFakeTimers()
    const { audio, context, nodes, failed } = environment()
    await audio.unlock()
    context.state = 'suspended'
    let resume: (() => void) | undefined
    context.resume.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resume = resolve
        }),
    )
    audio.play('alarm')
    vi.advanceTimersByTime(1100)
    context.state = 'running'
    resume?.()
    await Promise.resolve()
    expect(nodes).toHaveLength(0)
    expect(failed).toHaveBeenCalledWith('blocked')
    audio.dispose()
  })

  it('plays the selected melody through the real Start button, timer pulse, persistence and audio service', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(200000)
    localStorage.clear()
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
    const { context, nodes } = environment()
    vi.stubGlobal(
      'AudioContext',
      class {
        constructor() {
          return context
        }
      },
    )
    const pinia = createOwnedPinia()
    const persist = installPersistence(pinia)
    const observe = installTimerNotifications(pinia)
    const timer = useTimerStore(pinia)
    const tasks = useTasksStore(pinia)
    const access = useWorkspaceAccessStore(pinia)
    const notifications = useNotificationsStore(pinia)
    tasks.save({ title: 'Focus', duration: 1, category: 'Work' })
    timer.select(tasks.tasks[0]!.id)
    notifications.selectMode('alarm')
    notifications.selectSound('Drift')
    const wrapper = mount(
      defineComponent({
        setup() {
          useTimerPulse(timer, access)
          return () => h(FocusTimer)
        },
      }),
      { global: { plugins: [pinia] } },
    )
    try {
      for (let cycle = 1; cycle <= 3; cycle++) {
        if (cycle > 1) await wrapper.get('.controls button').trigger('click')
        await wrapper.get('button.play').trigger('click')
        await nextTick()
        context.state = 'suspended'
        context.resume.mockImplementation(async () => {
          context.state = 'running'
        })
        vi.advanceTimersByTime(60000)
        await Promise.resolve()
        await nextTick()
        expect(timer.state).toBe('expired')
        expect(timer.isFocusing).toBe(true)
        expect(nodes).toHaveLength(24 * cycle)
        expect(nodes[(cycle - 1) * 24]!.frequency.setValueAtTime).toHaveBeenCalledWith(440, 0.02)
        expect(notifications.playing).toBe('alarm')
        vi.advanceTimersByTime(1000)
        expect(nodes).toHaveLength(24 * cycle)
        notifications.stop()
        expect(timer.isFocusing).toBe(true)
      }
    } finally {
      wrapper.unmount()
      observe()
      persist()
      disposePinia(pinia)
    }
  })

  it('ignores a queued stop callback belonging to the previous playback', async () => {
    vi.useFakeTimers()
    const scheduled = vi.spyOn(globalThis, 'setTimeout')
    const { audio, changed } = environment()
    await audio.unlock()
    audio.play('chime')
    const previousStop = scheduled.mock.calls[0]![0]
    audio.stop()
    audio.play('alarm')
    if (typeof previousStop === 'function') previousStop()
    expect(changed).toHaveBeenLastCalledWith('alarm')
    audio.dispose()
  })

  it('gives each preset its own rhythm, envelope or timbre rather than only a transposition', () => {
    for (const [mode, count] of [
      ['chime', 4],
      ['alarm', 4],
    ] as const) {
      const signatures = Array.from({ length: count }, (_, variant) =>
        JSON.stringify(
          notificationScore(mode, variant).map(({ at, length, wave, attack }) => [
            at,
            length,
            wave,
            attack,
          ]),
        ),
      )
      expect(new Set(signatures).size).toBe(count)
    }
  })

  it('keeps only the first 30 seconds of long decoded imports in memory', async () => {
    const samples = Float32Array.from({ length: 400 }, (_, i) => i)
    const clipped = { length: 300, copyToChannel: vi.fn<AudioBuffer['copyToChannel']>() }
    const decoder = {
      decodeAudioData: vi.fn<OfflineAudioContext['decodeAudioData']>().mockResolvedValue({
        duration: 40,
        sampleRate: 10,
        numberOfChannels: 1,
        getChannelData: () => samples,
      } as unknown as AudioBuffer),
      createBuffer: vi
        .fn<OfflineAudioContext['createBuffer']>()
        .mockReturnValue(clipped as unknown as AudioBuffer),
    }
    vi.stubGlobal(
      'OfflineAudioContext',
      class {
        constructor() {
          return decoder
        }
      },
    )
    const { audio } = environment()
    const result = await audio.decode({ arrayBuffer: async () => new ArrayBuffer(8) } as Blob)
    expect(result).toBe(clipped)
    expect(decoder.createBuffer).toHaveBeenCalledWith(1, 300, 10)
    expect(clipped.copyToChannel).toHaveBeenCalledWith(samples.subarray(0, 300), 0)
    audio.dispose()
  })
})
