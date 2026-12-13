import { z } from 'zod'
import { defineNode } from '@singularity/core'
import type { AppServices } from '../services'
import { createPulseEstimator, type PulseEstimate } from '../lib/rppg'
import { isFrame, isLandmarks, type FrameValue, type LandmarksValue, type Point3 } from '../values'

type Estimator = ReturnType<typeof createPulseEstimator>

// Skin patches that stay clear of eyes, brows, lips and hair: mid-forehead and both cheeks.
const PATCHES: { center: number; w: number; h: number }[] = [
  { center: 151, w: 0.28, h: 0.1 },
  { center: 50, w: 0.14, h: 0.12 },
  { center: 280, w: 0.14, h: 0.12 },
]
const SAMPLE_W = 192

/** Heart rate from the colour of your skin, via face landmarks and the camera frame. */
export const Pulse = defineNode<{ strength: number }, AppServices>({
  type: 'vision.pulse',
  title: 'Pulse',
  category: 'vision',
  description: 'Reads your heart rate from tiny colour changes in your face (remote PPG). Needs good, even light and a still head. Not a medical device.',
  inputs: { video: { type: 'video' }, landmarks: { type: 'landmarks' } },
  outputs: {
    bpm: { type: 'number' },
    beat: { type: 'trigger' },
    pulse: { type: 'number', label: 'pulse (1 on each beat, decays)' },
    quality: { type: 'number' },
    stats: { type: 'any' },
  },
  params: z.object({ strength: z.number().min(0).max(1.5).default(0.45).describe('Beat strength') }),
  setup(ctx) {
    const canvas = document.createElement('canvas')
    ctx.state.canvas = canvas
    ctx.state.g = canvas.getContext('2d', { willReadFrequently: true })
    ctx.state.estimator = createPulseEstimator()
    ctx.state.lastFrame = -1
    ctx.state.pulse = 0
  },
  tick(ctx, inputs, time) {
    const video = inputs.video
    const lm = inputs.landmarks
    const est = ctx.state.estimator as Estimator
    ctx.state.pulse = (ctx.state.pulse as number) * 0.9
    const face = isLandmarks(lm) && lm.kind === 'face' ? (lm as LandmarksValue).points[0] : undefined
    if (isFrame(video) && video.width && face && video.frame !== ctx.state.lastFrame) {
      ctx.state.lastFrame = video.frame
      const rgb = sampleSkin(ctx.state.canvas, ctx.state.g, video, face)
      if (rgb) est.push(rgb, time)
    }
    const r: PulseEstimate & { face: boolean } = { ...est.estimate(time), face: !!face }
    if (r.beat) {
      ctx.state.pulse = ctx.params.strength
      ctx.emit('beat', 1)
    }
    if (r.bpm !== null) ctx.emit('bpm', r.bpm)
    ctx.emit('pulse', ctx.state.pulse)
    ctx.emit('quality', r.quality)
    ctx.emit('stats', r)
  },
  actions: [{ id: 'reset', label: 'Measure again', run: (ctx) => (ctx.state.estimator as Estimator).reset() }],
})

/** Mean RGB over the skin patches, read from a small copy of the frame. */
function sampleSkin(canvas: HTMLCanvasElement, g: CanvasRenderingContext2D, video: FrameValue, face: Point3[]): [number, number, number] | null {
  const w = SAMPLE_W
  const h = Math.round((SAMPLE_W * video.height) / video.width)
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  g.drawImage(video.source as CanvasImageSource, 0, 0, w, h)
  // Landmarks are in display space; undo the selfie mirror to address source pixels.
  const sx = (x: number) => (video.mirrored ? 1 - x : x)
  const faceW = Math.abs(face[454].x - face[234].x)
  let r = 0, gg = 0, b = 0, n = 0
  for (const p of PATCHES) {
    const c = face[p.center]
    if (!c) continue
    const pw = Math.max(2, Math.round(faceW * p.w * w))
    const ph = Math.max(2, Math.round(faceW * p.h * w))
    const x0 = Math.round(sx(c.x) * w - pw / 2)
    const y0 = Math.round(c.y * h - ph / 2)
    if (x0 < 0 || y0 < 0 || x0 + pw > w || y0 + ph > h) continue
    const d = g.getImageData(x0, y0, pw, ph).data
    for (let i = 0; i < d.length; i += 4) {
      r += d[i]
      gg += d[i + 1]
      b += d[i + 2]
      n++
    }
  }
  return n ? [r / n, gg / n, b / n] : null
}
