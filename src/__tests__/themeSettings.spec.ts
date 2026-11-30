import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import ThemeSettings from '@/components/ThemeSettings.vue'
import { setLanguage, t } from '@/i18n'
import { THEME_TRANSITION_MS } from '@/visuals/themeTransition'
import { APPEARANCE_KEY } from '@/stores/appearance'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  setLanguage('en')
  localStorage.removeItem('focusflow.language')
  localStorage.removeItem(APPEARANCE_KEY)
})

describe('theme cards', () => {
  it.each(['en', 'ru', 'de'] as const)(
    'keeps status slots mounted while applying in %s',
    async (locale) => {
      vi.useFakeTimers()
      vi.stubGlobal('matchMedia', () => ({ matches: false }))
      localStorage.removeItem(APPEARANCE_KEY)
      setLanguage(locale)
      const wrapper = mount(ThemeSettings, { global: { plugins: [createPinia()] } })
      try {
        const controls = wrapper.findAll('.selection').map((control) => control.element)
        expect(wrapper.find('.selection svg').exists()).toBe(false)
        await wrapper.get('input[value="1"]').setValue(true)
        expect(wrapper.findAll('.selection-spinner')).toHaveLength(1)
        expect(wrapper.find('.selection .selection-spinner').exists()).toBe(true)
        expect(wrapper.find('.selection-text').exists()).toBe(false)
        expect(localStorage.getItem(APPEARANCE_KEY)).toBe('1')
        await wrapper.get('input[value="2"]').setValue(true)
        expect(wrapper.findAll('.selection-spinner')).toHaveLength(1)
        expect(wrapper.find('.selection .selection-spinner').exists()).toBe(true)
        expect(wrapper.find('.selection-text').exists()).toBe(false)
        await vi.advanceTimersByTimeAsync(THEME_TRANSITION_MS - 1)
        expect(wrapper.findAll('.selection-spinner')).toHaveLength(1)
        await vi.advanceTimersByTimeAsync(1)
        expect(wrapper.find('.selection-spinner').exists()).toBe(false)
        expect(wrapper.findAll('.selection-text')[0]!.text()).toBe(t('Applied'))
        expect(wrapper.findAll('.selection').map((control) => control.element)).toEqual(controls)
        expect(wrapper.get('input[value="2"]').element).toHaveProperty('checked', true)
      } finally {
        wrapper.unmount()
      }
    },
  )

  it('applies immediately without a spinner with reduced motion', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    localStorage.removeItem(APPEARANCE_KEY)
    const wrapper = mount(ThemeSettings, { global: { plugins: [createPinia()] } })
    try {
      await wrapper.get('input[value="1"]').setValue(true)
      expect(wrapper.find('.selection-spinner').exists()).toBe(false)
      expect(localStorage.getItem(APPEARANCE_KEY)).toBe('1')
    } finally {
      wrapper.unmount()
    }
  })
})
