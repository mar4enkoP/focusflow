import { afterEach, describe, expect, it, vi } from 'vitest'
import { setLanguage, t } from '../i18n'

afterEach(() => {
  setLanguage('en')
  localStorage.removeItem('focusflow.language')
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('language preferences', () => {
  it('switches among all languages and persists German', () => {
    setLanguage('ru')
    expect(t('Settings')).toBe('Настройки')
    setLanguage('de')
    expect(t('Settings')).toBe('Einstellungen')
    expect(document.documentElement.lang).toBe('de-DE')
    expect(localStorage.getItem('focusflow.language')).toBe('de')
    setLanguage('en')
    expect(t('Settings')).toBe('Settings')
    expect(document.documentElement.lang).toBe('en')
  })

  it('restores the persisted German preference', async () => {
    localStorage.setItem('focusflow.language', 'de')
    vi.resetModules()
    const restored = await import('../i18n')
    expect(restored.language.value).toBe('de')
  })

  it('preserves task names in dynamic accessibility labels', () => {
    setLanguage('de')
    expect(t('Delete Work')).toBe('Löschen: Work')
    expect(t('  Save task  ')).toBe('  Aufgabe speichern  ')
    expect(t(42)).toBe(42)
  })
})
