import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { Runtime, createRegistry, defineNode, type Graph } from '../src'
import { Doubler, Sink, Source, registry } from './fixtures'

const chain = (value = 3): Graph => ({
  version: 1,
  nodes: [
    { id: 'a', type: 'test.source', params: { value }, position: { x: 0, y: 0 } },
    { id: 'b', type: 'test.doubler', params: {}, position: { x: 0, y: 0 } },
    { id: 'c', type: 'test.sink', params: {}, position: { x: 0, y: 0 } },
  ],
  edges: [
    { id: 'e1', from: { node: 'a', port: 'out' }, to: { node: 'b', port: 'in' } },
    { id: 'e2', from: { node: 'b', port: 'out' }, to: { node: 'c', port: 'in' } },
  ],
})

describe('Runtime', () => {
  it('pins an output so downstream nodes see the pinned value instead of what the node emits', async () => {
    const rt = new Runtime(registry, {})
    await rt.apply(chain(3))
    rt.pin('a', 'out', 10)
    rt.tick(0, 16)
    expect(rt.state('c').received).toEqual([20])
    expect(rt.value('a', 'out')).toBe(10)
    rt.pin('a', 'out', undefined)
    rt.tick(16, 16)
    expect(rt.state('c').received).toEqual([20, 6])
  })

  it('propagates values through a chain within a single tick', async () => {
    const rt = new Runtime(registry, {})
    await rt.apply(chain(3))
    rt.tick(0, 16)
    expect(rt.state('c').received).toEqual([6])
  })

  it('fires onInput for every emitted value', async () => {
    const rt = new Runtime(registry, {})
    await rt.apply(chain(2))
    rt.tick(0, 16)
    rt.tick(16, 16)
    expect(rt.state('c').events).toEqual([
      ['in', 4],
      ['in', 4],
    ])
  })

  it('applies defaults from the params schema', async () => {
    const rt = new Runtime(registry, {})
    const graph = chain()
    graph.nodes[0].params = {}
    await rt.apply(graph)
    rt.tick(0, 16)
    expect(rt.state('c').received).toEqual([2])
  })

  it('keeps unchanged node instances when the graph changes', async () => {
    const rt = new Runtime(registry, {})
    await rt.apply(chain(3))
    const sinkState = rt.state('c')
    await rt.apply(chain(5))
    expect(rt.state('c')).toBe(sinkState)
    rt.tick(0, 16)
    expect(rt.state('c').received).toEqual([10])
  })

  it('re-creates a node whose params changed when it has no onParams', async () => {
    const setup = vi.fn()
    const dispose = vi.fn()
    const Node = defineNode({ type: 't.p', title: 'P', category: 'fx', params: z.object({ k: z.number().default(0) }), setup, dispose })
    const rt = new Runtime(createRegistry([Node]), {})
    const graph = (k: number): Graph => ({ version: 1, nodes: [{ id: 'p', type: 't.p', params: { k }, position: { x: 0, y: 0 } }], edges: [] })
    await rt.apply(graph(1))
    await rt.apply(graph(2))
    expect(setup).toHaveBeenCalledTimes(2)
    expect(dispose).toHaveBeenCalledTimes(1)
  })

  it('calls onParams instead of re-creating when the node provides it', async () => {
    const setup = vi.fn()
    const onParams = vi.fn()
    const Node = defineNode({ type: 't.q', title: 'Q', category: 'fx', params: z.object({ k: z.number().default(0) }), setup, onParams })
    const rt = new Runtime(createRegistry([Node]), {})
    const graph = (k: number): Graph => ({ version: 1, nodes: [{ id: 'q', type: 't.q', params: { k }, position: { x: 0, y: 0 } }], edges: [] })
    await rt.apply(graph(1))
    await rt.apply(graph(2))
    expect(setup).toHaveBeenCalledTimes(1)
    expect(onParams).toHaveBeenCalledWith(expect.anything(), { k: 2 })
  })

  it('re-creates when onParams returns false', async () => {
    const setup = vi.fn()
    const Node = defineNode({ type: 't.r', title: 'R', category: 'fx', params: z.object({ k: z.number().default(0) }), setup, onParams: () => false })
    const rt = new Runtime(createRegistry([Node]), {})
    const graph = (k: number): Graph => ({ version: 1, nodes: [{ id: 'r', type: 't.r', params: { k }, position: { x: 0, y: 0 } }], edges: [] })
    await rt.apply(graph(1))
    await rt.apply(graph(2))
    expect(setup).toHaveBeenCalledTimes(2)
  })

  it('disposes removed nodes and stops routing to them', async () => {
    const dispose = vi.fn()
    const Tracked = defineNode({ ...Sink, type: 'test.sink', dispose })
    const rt = new Runtime(createRegistry([Source, Doubler, Tracked]), {})
    await rt.apply(chain())
    const graph = chain()
    graph.nodes.pop()
    graph.edges.pop()
    await rt.apply(graph)
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(() => rt.tick(0, 16)).not.toThrow()
  })

  it('does not tick a node until its async setup has finished', async () => {
    let release!: () => void
    const ticks = vi.fn()
    const Slow = defineNode({
      type: 't.slow', title: 'Slow', category: 'fx', params: z.object({}),
      setup: () => new Promise<void>((r) => (release = r)),
      tick: ticks,
    })
    const rt = new Runtime(createRegistry([Slow]), {})
    const applied = rt.apply({ version: 1, nodes: [{ id: 's', type: 't.slow', params: {}, position: { x: 0, y: 0 } }], edges: [] })
    rt.tick(0, 16)
    expect(ticks).not.toHaveBeenCalled()
    release()
    await applied
    rt.tick(16, 16)
    expect(ticks).toHaveBeenCalledTimes(1)
  })

  it('isolates a node that throws and records its error status', async () => {
    const Boom = defineNode({
      type: 't.boom', title: 'Boom', category: 'fx', params: z.object({}),
      tick() { throw new Error('kaboom') },
    })
    const rt = new Runtime(createRegistry([Boom, Source, Doubler, Sink]), {})
    const graph = chain(1)
    graph.nodes.push({ id: 'x', type: 't.boom', params: {}, position: { x: 0, y: 0 } })
    await rt.apply(graph)
    rt.tick(0, 16)
    expect(rt.status('x')).toMatchObject({ state: 'error', message: 'kaboom' })
    expect(rt.state('c').received).toEqual([2])
  })

  it('does not re-notify an unchanged status', async () => {
    const Chatty = defineNode({ type: 't.chatty', title: 'C', category: 'fx', params: z.object({}), tick: (ctx) => ctx.setStatus('busy', 'same') })
    const rt = new Runtime(createRegistry([Chatty]), {})
    const seen: string[] = []
    rt.onStatus((_id, s) => seen.push(s.state))
    await rt.apply({ version: 1, nodes: [{ id: 'c', type: 't.chatty', params: {}, position: { x: 0, y: 0 } }], edges: [] })
    rt.tick(0, 16)
    rt.tick(16, 16)
    rt.tick(32, 16)
    expect(seen).toEqual(['loading', 'ready', 'busy'])
  })

  it('notifies status listeners', async () => {
    const rt = new Runtime(registry, {})
    const seen: string[] = []
    rt.onStatus((id, s) => seen.push(`${id}:${s.state}`))
    await rt.apply(chain())
    expect(seen).toContain('a:ready')
  })
})

describe('Runtime actions', () => {
  it('runs a declared action against the live instance', async () => {
    const Node = defineNode({
      type: 't.act', title: 'Act', category: 'fx', params: z.object({}),
      actions: [{ id: 'poke', label: 'Poke', run: (ctx) => { ctx.state.poked = true } }],
    })
    const rt = new Runtime(createRegistry([Node]), {})
    await rt.apply({ version: 1, nodes: [{ id: 'n', type: 't.act', params: {}, position: { x: 0, y: 0 } }], edges: [] })
    await rt.action('n', 'poke')
    expect(rt.state('n').poked).toBe(true)
  })
})
