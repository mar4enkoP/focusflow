export interface DeadlineWorker {
  postMessage(message: { token: number; deadline?: number }): void
  terminate(): void
  onmessage: ((event: MessageEvent<{ token: number }>) => void) | null
  onerror: ((event: ErrorEvent) => void) | null
}

// The worker wakes the owner; it never owns task state or permission to play audio.
export function createDeadlineScheduler(
  expire: () => void,
  factory: () => DeadlineWorker = () =>
    new Worker(new URL('./deadline.worker.ts', import.meta.url), { type: 'module' }),
) {
  let worker: DeadlineWorker | undefined
  let fallback: ReturnType<typeof setTimeout> | undefined
  let token = 0
  let deadline: number | undefined
  let disposed = false
  function wake(current: number) {
    if (disposed || current !== token || deadline === undefined) return
    if (Date.now() < deadline) {
      arm()
      return
    }
    deadline = undefined
    clearTimeout(fallback)
    worker?.postMessage({ token: ++token })
    expire()
  }
  function arm() {
    clearTimeout(fallback)
    if (deadline === undefined) return
    const current = token
    // Also cover worker loading/failure; token arbitration permits one delivery.
    fallback = setTimeout(() => wake(current), Math.max(0, deadline - Date.now()))
    worker?.postMessage({ token, deadline })
  }
  try {
    worker = factory()
    worker.onmessage = ({ data }) => wake(data.token)
    worker.onerror = (event) => {
      event.preventDefault()
      worker?.terminate()
      worker = undefined
      arm()
    }
  } catch {
    /* Unsupported Worker or CSP: the deadline fallback remains available. */
  }
  return {
    schedule(value?: number) {
      if (disposed) return
      token += 1
      deadline = value
      clearTimeout(fallback)
      worker?.postMessage({ token })
      arm()
    },
    dispose() {
      disposed = true
      token += 1
      clearTimeout(fallback)
      worker?.terminate()
    },
  }
}
