import type { FrameValue } from '../values'

/** Center-crop a frame into a square canvas (applying mirroring) and encode it. */
export function captureSquare(frame: FrameValue, size: number, canvas = document.createElement('canvas')): HTMLCanvasElement {
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')!
  const s = Math.min(frame.width, frame.height)
  const sx = (frame.width - s) / 2
  const sy = (frame.height - s) / 2
  g.save()
  if (frame.mirrored) {
    g.translate(size, 0)
    g.scale(-1, 1)
  }
  g.drawImage(frame.source as CanvasImageSource, sx, sy, s, s, 0, 0, size, size)
  g.restore()
  return canvas
}

export const toBlob = (canvas: HTMLCanvasElement, quality = 0.72) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode failed'))), 'image/jpeg', quality))
