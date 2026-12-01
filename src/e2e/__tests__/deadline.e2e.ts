import { test, expect } from '@playwright/test'
import { readdir } from 'node:fs/promises'

test('production deadline worker reschedules and wakes without UI polling under CSP', async ({
  page,
}) => {
  const asset = (await readdir('dist/assets')).find((file) => file.startsWith('deadline.worker-'))
  expect(asset).toBeTruthy()
  await page.goto('/')
  const result = await page.evaluate(
    (url) =>
      new Promise<number[]>((resolve, reject) => {
        const worker = new Worker(url, { type: 'module' })
        const seen: number[] = []
        const timeout = setTimeout(() => {
          worker.terminate()
          reject(new Error('Worker did not wake'))
        }, 3000)
        worker.onerror = () => {
          clearTimeout(timeout)
          worker.terminate()
          reject(new Error('Worker failed or CSP blocked it'))
        }
        worker.onmessage = ({ data }: MessageEvent<{ token: number }>) => {
          seen.push(data.token)
          clearTimeout(timeout)
          worker.terminate()
          resolve(seen)
        }
        worker.postMessage({ token: 1, deadline: Date.now() + 100 })
        worker.postMessage({ token: 2 })
        worker.postMessage({ token: 3, deadline: Date.now() + 200 })
      }),
    `/assets/${asset}`,
  )
  expect(result).toEqual([3])
})
