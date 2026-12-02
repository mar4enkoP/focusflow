// Run after npm run build with npm run preview on localhost:4173.
// Real UI interactions in a fresh browser profile; no injected app state or compositing.
import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
const directory = new URL('../media/', import.meta.url)
await mkdir(directory, { recursive: true })
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'en-US' })
  const button = (name) => page.getByRole('button', { name, exact: true })
  async function capture(name) {
    await page.mouse.move(1100, 100)
    // Let scene lighting and panel transitions finish before recording pixels.
    await page.waitForTimeout(1800)
    await page.screenshot({ path: new URL(`v1.4-${name}.png`, directory).pathname })
  }
  await page.goto('http://127.0.0.1:4173/')
  await page.getByRole('textbox', { name: 'Task title', exact: true }).waitFor()
  await capture('welcome')
  for (const [title, minutes] of [
    ['Design the next chapter', '45'],
    ['Review project notes', '20'],
    ['Plan tomorrow', '15'],
  ]) {
    const input = page.getByRole('textbox', { name: 'Task title', exact: true })
    if (!(await input.isVisible())) await button('Add a task').click()
    await input.fill(title)
    const duration = page.getByRole('spinbutton', { name: 'Estimated minutes' })
    if (!(await duration.isVisible())) await input.press('Enter')
    await page.getByRole('spinbutton', { name: 'Estimated minutes' }).fill(minutes)
    await button('Add task').click()
    await button(`Focus on ${title}`).waitFor()
    await page.waitForTimeout(1000)
  }
  await capture('tasks')
  await button('Settings').click()
  await capture('language')
  await button('Appearance').click()
  await page.getByRole('radio', { name: 'Classic', exact: true }).check()
  await capture('settings')
  await button('Notifications').click()
  await button('Chime').click()
  await capture('notifications')
  await button('Music').click()
  await button('Soft Orbit').click()
  await button('Enable music').click()
  await capture('music')
  await page.keyboard.press('Escape')
  await button('Focus on Design the next chapter').click()
  await button('Start or resume timer').click()
  await capture('focus')
  await button('Music player').click()
  await capture('player')
} finally {
  await browser.close()
}
