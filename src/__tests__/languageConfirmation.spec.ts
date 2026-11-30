import { afterEach, describe, expect, it } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import SettingsPanel from '@/components/SettingsPanel.vue'
import { language, setLanguage } from '@/i18n'

afterEach(() => {
  setLanguage('en')
  localStorage.removeItem('focusflow.language')
})

function settings() {
  return mount(SettingsPanel, {
    props: { section: 'Language' },
  })
}

describe('language confirmation', () => {
  it('keeps the current language until confirmation, then persists German', async () => {
    setLanguage('en')
    const wrapper = settings()
    try {
      const originalSettings = wrapper.get('.settings-layout').element
      expect(wrapper.findAll('.language-option-name').map((name) => name.text())).toEqual([
        'English',
        'Deutsch',
        'Русский',
      ])
      await wrapper.get('.language-options button:nth-child(2)').trigger('click')
      expect(wrapper.get('.settings-layout').classes()).toContain('preview-hidden')
      expect(wrapper.emitted('preview')?.[0]).toEqual([true])
      expect(wrapper.emitted('motion')).toHaveLength(1)
      expect(wrapper.get('.preview-target').text()).toBe('Deutsch')
      expect(language.value).toBe('en')
      expect(wrapper.get('[role="dialog"]').text()).toContain('English')
      expect(wrapper.get('[role="dialog"]').text()).toContain('Deutsch')
      await wrapper.get('.confirmation-actions button:last-child').trigger('click')
      await flushPromises()
      expect(wrapper.emitted('motion')).toHaveLength(2)
      expect(language.value).toBe('de')
      expect(localStorage.getItem('focusflow.language')).toBe('de')
      expect(document.documentElement.lang).toBe('de-DE')
      expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
      expect(wrapper.get('h3').text()).toBe('Sprache')
      expect(wrapper.get('.settings-layout').element).toBe(originalSettings)
    } finally {
      wrapper.unmount()
    }
  })

  it.each(['cancel', 'escape'])(
    'dismisses with %s without changing preferences',
    async (action) => {
      setLanguage('ru')
      const wrapper = settings()
      try {
        await wrapper.get('.language-options button:nth-child(2)').trigger('click')
        if (action === 'cancel') {
          await wrapper.get('.confirmation-actions button:first-child').trigger('click')
        } else {
          await wrapper.get('[role="dialog"]').trigger('keydown', { key: 'Escape' })
        }
        expect(wrapper.emitted('motion')).toHaveLength(2)
        expect(language.value).toBe('ru')
        expect(localStorage.getItem('focusflow.language')).toBe('ru')
        expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
      } finally {
        wrapper.unmount()
      }
    },
  )

  it('ignores the active language', async () => {
    setLanguage('en')
    const wrapper = settings()
    try {
      await wrapper.get('.language-options button:first-child').trigger('click')
      expect(wrapper.emitted('motion')).toBeUndefined()
      expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    } finally {
      wrapper.unmount()
    }
  })
})
