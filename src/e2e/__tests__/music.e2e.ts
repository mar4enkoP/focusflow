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
  await page
    .locator('.music-settings')
    .getByRole('button', { name: 'Atmosphere', exact: true })
    .click()
  await expect(page.getByRole('button', { name: 'Import music', exact: true })).toHaveCount(0)
  await page.locator('.music-settings').getByRole('button', { name: 'Music', exact: true }).click()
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
  await expect(page.getByRole('dialog', { name: 'Import music', exact: true })).toBeVisible()
  await expect(page.locator('.settings-layout')).toHaveAttribute('inert', '')
  const surface = await page.locator('.settings-surface').boundingBox()
  const settings = await page.getByRole('dialog', { name: 'Settings', exact: true }).boundingBox()
  expect(Math.abs(surface!.width - settings!.width)).toBeLessThan(3)

  await expect(page.getByRole('button', { name: 'Local study.wav', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Cancel', exact: true }).last().click()
  await expect(page.getByRole('textbox', { name: 'Track title' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Local study.wav', exact: true })).toHaveCount(0)
  await page
    .locator('.music-settings input[type=file]:not([accept])')
    .setInputFiles({ name: 'Local study.wav', mimeType: 'audio/wav', buffer: bytes })
  await page.getByRole('textbox', { name: 'Artist', exact: true }).fill('Local artist')
  await expect(page.locator('.settings-surface')).not.toHaveClass(/surface-enter/)
  await expect(page.locator('.editor form')).toBeVisible()
  await page.screenshot({
    animations: 'disabled',
    path: testInfo.outputPath('music-import-details.png'),
  })
  const headingBefore = await page.locator('.editor header').boundingBox()
  await page.getByRole('button', { name: 'Choose fragment', exact: true }).click()
  await expect(page.locator('.steps')).toHaveClass(/second/)
  await expect(page.getByRole('slider', { name: 'Fragment end', exact: true })).toBeVisible()
  const headingAfter = await page.locator('.editor header').boundingBox()
  expect(Math.abs(headingAfter!.y - headingBefore!.y)).toBeLessThan(2)
  await page.screenshot({
    animations: 'disabled',
    path: testInfo.outputPath('music-import-fragment.png'),
  })

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.screenshot({
    animations: 'disabled',
    path: testInfo.outputPath('music-import-desktop.png'),
  })
  await page.setViewportSize({ width: 390, height: 844 })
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
  await page.getByRole('button', { name: 'Notifications', exact: true }).click()
  await page.getByRole('button', { name: 'Chime', exact: true }).click()
  await page.locator('.notification-settings input[type=file]').setInputFiles({
    name: 'Notification.wav',
    mimeType: 'audio/wav',
    buffer: bytes,
  })
  await expect(page.getByRole('dialog', { name: 'Import sound', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save fragment', exact: true })).toBeVisible()
  await page.screenshot({
    animations: 'disabled',
    path: testInfo.outputPath('sound-import-fragment.png'),
  })
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1280, height: 720 },
    { width: 390, height: 600 },
  ]) {
    await page.setViewportSize(viewport)
    const panel = page.locator('.settings-surface')
    const bounds = await panel.boundingBox()
    const actions = await page
      .getByRole('button', { name: 'Save fragment', exact: true })
      .boundingBox()
    expect(actions!.y + actions!.height).toBeLessThanOrEqual(bounds!.y + bounds!.height)
    expect(await panel.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
    await panel.hover()
    await page.mouse.wheel(0, 400)
    expect(await panel.evaluate((el) => el.scrollTop)).toBe(0)
  }
  await page.setViewportSize({ width: 390, height: 844 })

  await expect(page.locator('.settings-layout')).toHaveAttribute('inert', '')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Import sound', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Import sound', exact: true })).toBeFocused()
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
