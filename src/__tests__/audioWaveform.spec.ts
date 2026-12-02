import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import AudioWaveform from '@/components/AudioWaveform.vue'

describe('audio waveform selection', () => {
  const props = { peaks: [0.2, 0.8, 0.4], duration: 60, start: 5, end: 30 }
  it('lets keyboard users adjust both boundaries in seconds', async () => {
    const wrapper = mount(AudioWaveform, { props })
    const handles = wrapper.findAll('[role="slider"]')
    await handles[0]!.trigger('keydown', { key: 'ArrowRight' })
    await handles[1]!.trigger('keydown', { key: 'ArrowLeft', shiftKey: true })
    await handles[1]!.trigger('keydown', { key: 'End' })
    expect(wrapper.emitted('change')).toEqual([
      ['start', 6],
      ['end', 25],
      ['end', 60],
    ])
    expect(handles[1]!.attributes('aria-valuetext')).toBe('0:30')
    wrapper.unmount()
  })
  it('drags on the waveform and stops on pointer cancellation', async () => {
    const wrapper = mount(AudioWaveform, { props })
    const svg = wrapper.get('svg')
    svg.element.setPointerCapture = vi.fn<(pointerId: number) => void>()
    vi.spyOn(svg.element, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      width: 600,
      top: 0,
      bottom: 120,
      right: 700,
      height: 120,
      x: 100,
      y: 0,
      toJSON: () => ({}),
    })
    const down = new MouseEvent('pointerdown', { clientX: 200 })
    Object.defineProperty(down, 'pointerId', { value: 1 })
    wrapper.findAll('[role="slider"]')[0]!.element.dispatchEvent(down)
    svg.element.dispatchEvent(new MouseEvent('pointermove', { clientX: 250 }))
    await svg.trigger('pointercancel')
    svg.element.dispatchEvent(new MouseEvent('pointermove', { clientX: 300 }))
    expect(wrapper.emitted('change')).toEqual([
      ['start', 10],
      ['start', 15],
    ])
    wrapper.unmount()
  })
  it('does not edit a disabled waveform', async () => {
    const wrapper = mount(AudioWaveform, { props: { ...props, disabled: true } })
    await wrapper.get('[role="slider"]').trigger('keydown', { key: 'ArrowRight' })
    wrapper
      .get('[role="slider"]')
      .element.dispatchEvent(new MouseEvent('pointerdown', { clientX: 100 }))
    expect(wrapper.emitted('change')).toBeUndefined()
    expect(wrapper.get('[role="slider"]').attributes('tabindex')).toBe('-1')
    wrapper.unmount()
  })
})
