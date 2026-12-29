import { boardCenters } from '../Board'
import { frameLayout, height, vector, width, type ExportProps } from './graphics'

export const seconds = 2
export const fps = 24
export function videoType() {
  if (
    typeof MediaRecorder === 'undefined' ||
    typeof MediaRecorder.isTypeSupported !== 'function' ||
    typeof HTMLCanvasElement === 'undefined' ||
    typeof HTMLCanvasElement.prototype.captureStream !== 'function'
  )
    return undefined
  return ['video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((type) =>
    MediaRecorder.isTypeSupported(type),
  )
}

async function slide(props: ExportProps, index: number, signal: AbortSignal) {
  signal.throwIfAborted()
  const url = URL.createObjectURL(vector(props, index))
  const image = new Image()
  try {
    image.src = url
    await image.decode()
    signal.throwIfAborted()
    return image
  } finally {
    URL.revokeObjectURL(url)
  }
}

function paint(
  ctx: CanvasRenderingContext2D,
  props: ExportProps,
  images: HTMLImageElement[],
  elapsed: number,
) {
  const count = images.length
  const position = Math.min(count, elapsed / (seconds * 1000))
  const index = Math.min(count - 1, Math.floor(position))
  const u = position - index
  const step = props.guide.steps[index]
  ctx.drawImage(images[index], 0, 0, width, height)
  const { x, y, w } = frameLayout
  const factor = w / 2020
  // Pulse the physical targets. A dashed amber outline on the underlying
  // release frame remains visible after the pulse fades.
  for (const key of step.keys) {
    const c = boardCenters[key]
    ctx.beginPath()
    ctx.arc(x + (c.x + 55) * factor, y + (c.y + 42) * factor, factor * (54 + 25 * u), 0, 2 * Math.PI)
    ctx.lineWidth = 5
    ctx.strokeStyle = step.kind === 'Release' ? '#d57c1f' : '#7553ed'
    ctx.globalAlpha = Math.max(0, 1 - u * 1.6)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  const span = (width - 128) / count
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = '#d9dbec'
    ctx.fillRect(64 + i * span, 1040, span - 8, 9)
    ctx.fillStyle = '#6844d8'
    ctx.fillRect(64 + i * span, 1040, (span - 8) * Math.min(1, Math.max(0, position - i)), 9)
  }
}

export async function encode(
  props: ExportProps,
  mimeType: string,
  signal: AbortSignal,
  onStep: (step: number) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw new Error('Canvas is unavailable.')
  // Finish decoding all local diagrams before starting the real-time clock.
  const images: HTMLImageElement[] = []
  for (let i = 0; i < props.guide.steps.length; i++) images.push(await slide(props, i, signal))
  signal.throwIfAborted()
  if (!images.length || document.hidden) throw new Error('Export needs a visible tab.')
  paint(ctx, props, images, 0)
  const stream = canvas.captureStream(fps)
  try {
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 })
    return await new Promise<Blob>((resolve, reject) => {
      let request = 0
      let elapsed = 0
      let previous = 0
      let complete = false
      let lastPaint = -Infinity
      let step = -1
      const chunks: Blob[] = []
      function clear() {
        cancelAnimationFrame(request)
        signal.removeEventListener('abort', cancel)
        document.removeEventListener('visibilitychange', visibility)
      }
      function cancel() {
        clear()
        if (recorder.state !== 'inactive') recorder.stop()
        reject(new Error('Video export interrupted.'))
      }
      function visibility() {
        if (document.hidden) cancel()
      }
      function draw(now: number) {
        // On a slow encoder, stretch the clip instead of losing a whole step.
        if (previous) elapsed += Math.min(now - previous, 250)
        previous = now
        const index = Math.min(images.length - 1, Math.floor(elapsed / (seconds * 1000)))
        if (index !== step) {
          step = index
          onStep(step)
        }
        const done = elapsed >= images.length * seconds * 1000
        if (done || now - lastPaint >= 1000 / fps - 1) {
          try {
            paint(ctx!, props, images, elapsed)
          } catch {
            cancel()
            return
          }
          lastPaint = now
        }
        if (done) {
          complete = true
          if (recorder.state !== 'inactive') recorder.stop()
        } else request = requestAnimationFrame(draw)
      }
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data)
      }
      recorder.onerror = cancel
      recorder.onstop = () => {
        clear()
        const blob = new Blob(chunks, { type: recorder.mimeType || mimeType })
        if (complete && blob.size && !signal.aborted) resolve(blob)
        else reject(new Error('Video recording was incomplete.'))
      }
      recorder.start()
      signal.addEventListener('abort', cancel, { once: true })
      document.addEventListener('visibilitychange', visibility)
      request = requestAnimationFrame(draw)
    })
  } finally {
    for (const track of stream.getTracks()) track.stop()
  }
}
