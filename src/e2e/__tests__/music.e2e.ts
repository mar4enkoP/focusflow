import { test, expect } from '@playwright/test'
import { addTask } from './browserHelpers'

test('music preferences persist and focus player expands without changing timer', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await addTask(page, 'Music session')
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('button', { name: 'Music', exact: true }).click()
  await page.getByRole('button', { name: 'Soft Orbit', exact: true }).click()
  await page.getByRole('button', { name: 'Enable music', exact: true }).click()
  await page.getByRole('slider', { name: 'Volume' }).fill('25')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Focus on Music session', exact: true }).click()
  await page.getByRole('button', { name: 'Start or resume timer' }).click()
  const toggle = page.getByRole('button', { name: 'Music player', exact: true })
  await toggle.click()
  await expect(page.getByRole('button', { name: 'Disable music' })).toHaveCount(0)
  await expect(page.getByRole('progressbar', { name: 'Track progress' })).toBeVisible()
  await expect(page.locator('.track-heading')).toContainText('Soft Orbit')
  await expect(page.getByRole('slider', { name: 'Volume' })).toHaveValue('25')
  await page.getByRole('button', { name: 'Next track' }).click()
  await expect(page.locator('.track-heading')).toContainText('Stillwater')
  await page.getByRole('button', { name: 'Close music player' }).click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('button', { name: 'Pause timer', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Pause timer', exact: true }).click()
  await page.reload()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('button', { name: 'Music', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Stillwater', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('slider', { name: 'Volume' })).toHaveValue('25')
})

test('custom music survives reload and can be removed on a narrow screen', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await addTask(page, 'Imported soundtrack')
  async function openMusic() {
    await page.getByRole('button', { name: 'Settings', exact: true }).click()
    await page.getByRole('button', { name: 'Music', exact: true }).click()
  }
  await openMusic()
  // Original one-second PCM sine wave; exercises real browser decoding and IndexedDB.
  const rate = 8000
  const bytes = Buffer.alloc(44 + rate * 2)
  bytes.write('RIFF', 0)
  bytes.writeUInt32LE(bytes.length - 8, 4)
  bytes.write('WAVEfmt ', 8)
  bytes.writeUInt32LE(16, 16)
  bytes.writeUInt16LE(1, 20)
  bytes.writeUInt16LE(1, 22)
  bytes.writeUInt32LE(rate, 24)
  bytes.writeUInt32LE(rate * 2, 28)
  bytes.writeUInt16LE(2, 32)
  bytes.writeUInt16LE(16, 34)
  bytes.write('data', 36)
  bytes.writeUInt32LE(rate * 2, 40)
  for (let i = 0; i < rate; i++)
    bytes.writeInt16LE(Math.round(Math.sin((i * 2 * Math.PI * 220) / rate) * 1000), 44 + i * 2)
  await page
    .locator('.music-settings input[type=file]:not([accept])')
    .setInputFiles({ name: 'Local study.wav', mimeType: 'audio/wav', buffer: bytes })
  await expect(page.getByRole('textbox', { name: 'Track title' })).toHaveValue('Local study.wav')
  await expect(page.getByRole('button', { name: 'Local study.wav', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Cancel', exact: true }).last().click()
  await expect(page.getByRole('textbox', { name: 'Track title' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Local study.wav', exact: true })).toHaveCount(0)
  await page
    .locator('.music-settings input[type=file]:not([accept])')
    .setInputFiles({ name: 'Local study.wav', mimeType: 'audio/wav', buffer: bytes })
  await page.getByRole('textbox', { name: 'Artist', exact: true }).fill('Local artist')
  await page.getByRole('button', { name: 'Choose fragment', exact: true }).click()
  await page.getByRole('spinbutton', { name: 'Fragment end', exact: true }).fill('0.5')
  await page.getByRole('button', { name: 'Save import', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Local study.wav', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: 'Preview music: Local study.wav' }).click()
  await expect(page.getByRole('button', { name: 'Stop preview: Local study.wav' })).toBeVisible()
  await page.getByRole('button', { name: 'Stop preview: Local study.wav' }).click()
  await page.screenshot({
    animations: 'disabled',
    path: testInfo.outputPath('music-settings-mobile.png'),
  })
  await page.reload()
  await openMusic()
  await expect(page.getByRole('button', { name: 'Local study.wav', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('textbox', { name: 'Track title' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Edit track: Local study.wav' }).click()
  await expect(page.getByRole('textbox', { name: 'Artist', exact: true })).toHaveValue(
    'Local artist',
  )
  await page.getByRole('textbox', { name: 'Artist', exact: true }).fill('Edited artist')
  await page.getByRole('button', { name: 'Save track details' }).click()
  await expect(page.getByRole('textbox', { name: 'Track title' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Delete track: Local study.wav' }).click()
  await expect(page.getByRole('button', { name: 'Local study.wav', exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Focus on Imported soundtrack' }).click()
  await page.getByRole('button', { name: 'Music player', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Next track' })).toBeVisible()
  await page.screenshot({
    animations: 'disabled',
    path: testInfo.outputPath('music-player-mobile.png'),
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
