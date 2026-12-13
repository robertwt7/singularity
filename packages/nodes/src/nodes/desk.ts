import { z } from 'zod'
import { defineNode } from '@singularity/core'
import type { AppServices } from '../services'
import { createPostureMonitor, faceMetrics, type PostureSnapshot } from '../lib/posture'
import { isLandmarks, type LandmarksValue } from '../values'

type Monitor = ReturnType<typeof createPostureMonitor>

/** Desk posture, screen distance and blink rate from the face, against a calibrated baseline. */
export const Posture = defineNode<Record<string, never>, AppServices>({
  type: 'vision.posture',
  title: 'Posture',
  category: 'vision',
  description: 'Watches how you sit at a desk: leaning in, slouching, a tilted head, how far you are from the screen and how often you blink. Calibrate first, sitting the way you want to sit.',
  inputs: { landmarks: { type: 'landmarks' }, blink: { type: 'number' } },
  outputs: {
    state: { type: 'text', label: 'state (good, leaning-in, slouching, tilted, away)' },
    score: { type: 'number', label: 'score (% of time sitting well)' },
    blinkRate: { type: 'number', label: 'blinks a minute' },
    distance: { type: 'number', label: 'distance (cm, rough)' },
    present: { type: 'number' },
    nudge: { type: 'text' },
    alert: { type: 'trigger' },
    stats: { type: 'any' },
  },
  params: z.object({}),
  setup(ctx) {
    ctx.state.monitor = createPostureMonitor()
    ctx.state.calibrateAt = null
    ctx.state.lastState = ''
  },
  tick(ctx, inputs, time) {
    const monitor = ctx.state.monitor as Monitor
    if (ctx.state.calibrateAt === -1) {
      monitor.calibrate(time)
      ctx.state.calibrateAt = time
    }
    const lm = inputs.landmarks
    const face = isLandmarks(lm) && lm.kind === 'face' ? (lm as LandmarksValue).points[0] : undefined
    const metrics = face ? faceMetrics(face, (lm as LandmarksValue).aspect ?? 16 / 9) : null
    const blink = face && typeof inputs.blink === 'number' ? inputs.blink : null
    const s: PostureSnapshot = monitor.push(metrics, blink, time)
    if (s.state !== ctx.state.lastState) {
      ctx.state.lastState = s.state
      ctx.emit('state', s.state)
    }
    ctx.emit('score', s.score)
    if (s.blinkRate !== null) ctx.emit('blinkRate', s.blinkRate)
    if (s.distance !== null) ctx.emit('distance', Math.round(s.distance))
    ctx.emit('present', s.present ? 1 : 0)
    if (s.nudge) {
      ctx.emit('nudge', s.nudge.text)
      ctx.emit('alert', 1)
    }
    ctx.emit('stats', s)
  },
  actions: [
    {
      id: 'calibrate',
      label: 'Calibrate (sit well for 3 s)',
      // Calibration starts on the next tick so it uses the frame clock.
      run: (ctx) => void (ctx.state.calibrateAt = -1),
    },
    { id: 'reset', label: 'Reset', run: (ctx) => (ctx.state.monitor as Monitor).reset() },
  ],
})
