import { z } from 'zod'
import { defineNode, createRegistry } from '../src'

export const Source = defineNode({
  type: 'test.source',
  title: 'Source',
  category: 'input',
  outputs: { out: { type: 'number' }, label: { type: 'text' } },
  params: z.object({ value: z.number().default(1) }),
  tick(ctx) {
    ctx.emit('out', ctx.params.value)
  },
})

export const Doubler = defineNode({
  type: 'test.doubler',
  title: 'Doubler',
  category: 'transform',
  inputs: { in: { type: 'number' } },
  outputs: { out: { type: 'number' } },
  params: z.object({}),
  tick(ctx, inputs) {
    if (typeof inputs.in === 'number') ctx.emit('out', inputs.in * 2)
  },
})

export const Sink = defineNode({
  type: 'test.sink',
  title: 'Sink',
  category: 'output',
  inputs: { in: { type: 'number' }, text: { type: 'text' } },
  params: z.object({}),
  setup(ctx) {
    ctx.state.received = [] as unknown[]
    ctx.state.events = [] as unknown[]
  },
  tick(ctx, inputs) {
    ;(ctx.state.received as unknown[]).push(inputs.in)
  },
  onInput(ctx, port, value) {
    ;(ctx.state.events as unknown[]).push([port, value])
  },
})

export const registry = createRegistry([Source, Doubler, Sink])
