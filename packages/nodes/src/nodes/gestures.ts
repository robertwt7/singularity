import { z } from 'zod'
import { defineNode } from '@singularity/core'
import type { AppServices } from '../services'
import { createGestureReader, type Command } from '../lib/gestures'
import { isLandmarks, type LandmarksValue } from '../values'

type Reader = ReturnType<typeof createGestureReader>

/** Deliberate hand commands (swipe, pinch, hold) from the Hands node, for hands-free control. */
export const Gestures = defineNode<Record<string, never>, AppServices>({
  type: 'vision.gestures',
  title: 'Gesture commands',
  category: 'vision',
  description: 'Turns one hand into commands: swipe left or right, pinch to click, hold an open palm, thumbs up. Also a smoothed pointer from your index finger.',
  inputs: { landmarks: { type: 'landmarks' }, gesture: { type: 'text' }, pinch: { type: 'number' } },
  outputs: {
    command: { type: 'text', label: 'command (next, prev, pinch, palm, confirm)' },
    fired: { type: 'trigger' },
    pointing: { type: 'number' },
    hold: { type: 'number', label: 'hold (0..1 while holding an open palm)' },
    stats: { type: 'any' },
  },
  params: z.object({}),
  setup(ctx) {
    ctx.state.reader = createGestureReader()
    ctx.state.count = 0
    ctx.state.lastLandmarks = null
  },
  tick(ctx, inputs, time) {
    const lm = inputs.landmarks
    // Only read new detections; the Hands node emits once per camera frame.
    if (lm === ctx.state.lastLandmarks) return
    ctx.state.lastLandmarks = lm
    const hands = isLandmarks(lm) && lm.kind === 'hands' ? (lm as LandmarksValue).points : []
    const gesture = typeof inputs.gesture === 'string' ? inputs.gesture.split(' + ')[0] : 'None'
    const pinch = typeof inputs.pinch === 'number' ? inputs.pinch : 0
    const s = (ctx.state.reader as Reader).push({ hands, gesture, pinch }, time)
    let event: { command: Command; n: number } | null = null
    if (s.command) {
      event = { command: s.command, n: ++ctx.state.count }
      ctx.emit('command', s.command)
      ctx.emit('fired', 1)
    }
    ctx.emit('pointing', s.pointing ? 1 : 0)
    ctx.emit('hold', s.hold)
    ctx.emit('stats', { ...s, event: event ?? ctx.state.lastEvent ?? null })
    if (event) ctx.state.lastEvent = event
  },
})
