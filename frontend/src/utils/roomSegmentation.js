// Adapted from the original segmentRoomWalls pipeline. Only the resized RGB
// image enters the worker. Terminating it releases model memory on mobile too.
export async function segmentRoomWalls(canvas, signal, onProgress) {
  signal.throwIfAborted()
  const scale = Math.min(1, 513 / Math.max(canvas.width, canvas.height))
  const small = document.createElement('canvas')
  small.width = Math.max(1, Math.round(canvas.width * scale))
  small.height = Math.max(1, Math.round(canvas.height * scale))
  const ctx = small.getContext('2d')
  ctx.drawImage(canvas, 0, 0, small.width, small.height)
  const pixels = ctx.getImageData(0, 0, small.width, small.height)
  const worker = new Worker(new URL('./roomSegmentation.worker.js', import.meta.url), { type: 'module' })
  let timer, cancel
  try {
    return await new Promise((resolve, reject) => {
      cancel = () => reject(signal.reason)
      signal.addEventListener('abort', cancel, { once: true })
      const unavailable = () => reject(new Error('Wall detection is unavailable. Retry or select the wall by hand.'))
      timer = setTimeout(unavailable, 45000)
      worker.onerror = unavailable
      worker.onmessage = ({ data }) => {
        if (data.status === 'detecting') onProgress?.('Detecting walls…')
        else if (!data.mask) unavailable()
        else if (!data.mask.some(Boolean)) reject(new Error('No walls detected. Try a brighter photo or select a wall by hand.'))
        else resolve(data)
      }
      worker.postMessage(pixels, [pixels.data.buffer])
    })
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
    worker.terminate()
  }
}
