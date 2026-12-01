import { afterEach, expect, it, vi } from 'vitest'
import { createDeadlineScheduler, type DeadlineWorker } from '@/deadlineScheduler'
afterEach(() => vi.useRealTimers())
function fixture() {
  vi.useFakeTimers()
  vi.setSystemTime(1000)
  const worker: DeadlineWorker = {
    postMessage: vi.fn<DeadlineWorker['postMessage']>(),
    terminate: vi.fn<DeadlineWorker['terminate']>(),
    onmessage: null,
    onerror: null,
  }
  const expire = vi.fn<() => void>()
  const scheduler = createDeadlineScheduler(expire, () => worker)
  return { worker, expire, scheduler }
}
it('delivers once when worker and fallback both report the deadline', () => {
  const { worker, expire, scheduler } = fixture()
  scheduler.schedule(2000)
  vi.setSystemTime(2000)
  worker.onmessage?.({ data: { token: 1 } } as MessageEvent)
  vi.advanceTimersByTime(2000)
  worker.onmessage?.({ data: { token: 1 } } as MessageEvent)
  expect(expire).toHaveBeenCalledTimes(1)
  scheduler.dispose()
})
it('cancels and reschedules without accepting stale worker messages', () => {
  const { worker, expire, scheduler } = fixture()
  scheduler.schedule(2000)
  scheduler.schedule()
  scheduler.schedule(4000)
  vi.advanceTimersByTime(1000)
  worker.onmessage?.({ data: { token: 1 } } as MessageEvent)
  expect(expire).not.toHaveBeenCalled()
  vi.advanceTimersByTime(2000)
  expect(expire).toHaveBeenCalledTimes(1)
  scheduler.dispose()
  expect(worker.terminate).toHaveBeenCalledTimes(1)
})
it('falls back if workers are unavailable and cancels on disposal', () => {
  vi.useFakeTimers()
  const expire = vi.fn<() => void>()
  const scheduler = createDeadlineScheduler(expire, () => {
    throw new Error('unsupported')
  })
  scheduler.schedule(Date.now() + 100)
  vi.advanceTimersByTime(100)
  expect(expire).toHaveBeenCalledTimes(1)
  scheduler.schedule(Date.now() + 100)
  scheduler.dispose()
  vi.advanceTimersByTime(100)
  expect(expire).toHaveBeenCalledTimes(1)
})
