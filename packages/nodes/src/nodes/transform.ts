import { z } from 'zod'
import { defineNode } from '@singularity/core'
import type { AppServices } from '../services'

export const Prompt = defineNode<{ template: string; fallback: string }, AppServices>({
  type: 'transform.prompt',
  title: 'Prompt',
  category: 'transform',
  description: 'Fills a template: {a} and {b} are replaced by the incoming text.',
  inputs: { a: { type: 'text' }, b: { type: 'text' } },
  outputs: { text: { type: 'text' } },
  params: z.object({
    template: z.string().default('{a}').describe('Template'),
    fallback: z.string().default('').describe('Used until {a} arrives'),
  }),
  tick(ctx, inputs) {
    const a = typeof inputs.a === 'string' && inputs.a.trim() ? inputs.a.trim() : ctx.params.fallback
    const b = typeof inputs.b === 'string' ? inputs.b.trim() : ''
    if (!a) return
    const text = ctx.params.template.replaceAll('{a}', a).replaceAll('{b}', b)
    if (text !== ctx.state.last) {
      ctx.state.last = text
      ctx.emit('text', text)
    }
  },
})

export const Keywords = defineNode<{ words: string }, AppServices>({
  type: 'transform.keywords',
  title: 'Keyword Trigger',
  category: 'transform',
  description: 'Fires when incoming text contains one of the words.',
  inputs: { text: { type: 'text' } },
  outputs: { trigger: { type: 'trigger' }, word: { type: 'text' } },
  params: z.object({ words: z.string().default('fire, ice, storm').describe('Words (comma separated)') }),
  onInput(ctx, _port, value) {
    if (typeof value !== 'string') return
    const lower = value.toLowerCase()
    const hit = ctx.params.words.split(',').map((w) => w.trim().toLowerCase()).find((w) => w && lower.includes(w))
    if (hit) {
      ctx.emit('word', hit)
      ctx.emit('trigger', 1)
    }
  },
})

export const Oscillator = defineNode<{ speed: number; shape: 'sine' | 'saw' | 'pulse' }, AppServices>({
  type: 'transform.lfo',
  title: 'LFO',
  category: 'transform',
  description: 'A slow wave from 0 to 1, for when nothing should ever be still.',
  outputs: { value: { type: 'number' } },
  params: z.object({
    speed: z.number().min(0.01).max(10).default(0.3).describe('Speed (Hz)'),
    shape: z.enum(['sine', 'saw', 'pulse']).default('sine').describe('Shape'),
  }),
  tick(ctx, _inputs, time) {
    const phase = ((time / 1000) * ctx.params.speed) % 1
    const v = ctx.params.shape === 'sine' ? 0.5 - 0.5 * Math.cos(phase * Math.PI * 2) : ctx.params.shape === 'saw' ? phase : phase < 0.5 ? 1 : 0
    ctx.emit('value', v)
  },
})
