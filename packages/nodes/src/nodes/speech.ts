import { z } from 'zod'
import { defineNode } from '@singularity/core'
import type { AppServices } from '../services'
import { createAligner } from '../lib/align'
import { createDeliveryMeter, type DeliverySnapshot } from '../lib/delivery'

type Aligner = ReturnType<typeof createAligner>
type Meter = ReturnType<typeof createDeliveryMeter>

/** Live speaking metrics, and the speaker's position in a script for a teleprompter. */
export const Delivery = defineNode<{ script: string }, AppServices>({
  type: 'audio.delivery',
  title: 'Delivery',
  category: 'audio',
  description: 'Pace, filler words, long pauses and eye contact while you talk. Give it a script and it follows your place in it.',
  inputs: { text: { type: 'text' }, partial: { type: 'text' }, level: { type: 'number' }, gaze: { type: 'number' } },
  outputs: {
    wpm: { type: 'number' },
    fillers: { type: 'number' },
    pauses: { type: 'number' },
    eye: { type: 'number', label: 'eye contact %' },
    cursor: { type: 'number', label: 'script position (word)' },
    stats: { type: 'any' },
  },
  params: z.object({ script: z.string().max(20_000).default('').describe('Script (optional)') }),
  setup(ctx) {
    ctx.state.meter = createDeliveryMeter()
    ctx.state.aligner = ctx.params.script.trim() ? createAligner(ctx.params.script) : null
    ctx.state.cursor = -1
  },
  onInput(ctx, port, value) {
    if (typeof value !== 'string') return
    const meter = ctx.state.meter as Meter
    const now = performance.now()
    if (port === 'text') meter.final(value, now)
    else if (port === 'partial') meter.partial(value, now)
    else return
    const aligner = ctx.state.aligner as Aligner | null
    if (aligner) ctx.state.cursor = aligner.update(meter.snapshot(now).transcript)
  },
  tick(ctx, inputs, time) {
    const meter = ctx.state.meter as Meter
    if (typeof inputs.level === 'number') meter.level(inputs.level, time)
    // Face emits null when nobody is in frame: that time isn't measured, rather than counted as looking away.
    if (inputs.gaze !== undefined) meter.gaze(typeof inputs.gaze === 'number' ? inputs.gaze : null, time)
    const snap: DeliverySnapshot & { cursor: number } = { ...meter.snapshot(time), cursor: ctx.state.cursor as number }
    ctx.emit('wpm', snap.wpm)
    ctx.emit('fillers', snap.fillers)
    ctx.emit('pauses', snap.pauses)
    if (snap.eyeContact !== null) ctx.emit('eye', snap.eyeContact)
    ctx.emit('cursor', snap.cursor)
    ctx.emit('stats', snap)
  },
  actions: [
    {
      id: 'reset',
      label: 'Start over',
      run(ctx) {
        ctx.state.meter = createDeliveryMeter()
        ctx.state.aligner?.reset()
        ctx.state.cursor = -1
      },
    },
  ],
})
