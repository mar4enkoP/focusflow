// A single one-shot wake-up, not a polling or keep-alive loop.
let pending: ReturnType<typeof setTimeout> | undefined
self.onmessage = ({ data }: MessageEvent<{ token: number; deadline?: number }>) => {
  clearTimeout(pending)
  if (data.deadline === undefined) return
  const wake = () => {
    const remaining = data.deadline! - Date.now()
    if (remaining > 0) pending = setTimeout(wake, remaining)
    else self.postMessage({ token: data.token })
  }
  wake()
}
export {}
