import { describe, expect, it } from 'vitest'
import { validateGraph, topoOrder, canConnect, type Graph } from '../src'
import { registry } from './fixtures'

const g = (nodes: Graph['nodes'], edges: Graph['edges']): Graph => ({ version: 1, nodes, edges })
const n = (id: string, type: string) => ({ id, type, params: {}, position: { x: 0, y: 0 } })
const e = (from: string, fromPort: string, to: string, toPort: string) => ({
  id: `${from}.${fromPort}->${to}.${toPort}`,
  from: { node: from, port: fromPort },
  to: { node: to, port: toPort },
})

describe('canConnect', () => {
  it('matches identical types', () => expect(canConnect('number', 'number')).toBe(true))
  it('rejects different types', () => expect(canConnect('text', 'number')).toBe(false))
  it('lets an image feed a video input', () => expect(canConnect('image', 'video')).toBe(true))
  it('does not let video feed an image input', () => expect(canConnect('video', 'image')).toBe(false))
  it('any accepts everything', () => expect(canConnect('landmarks', 'any')).toBe(true))
})

describe('validateGraph', () => {
  it('accepts a valid chain', () => {
    const graph = g([n('a', 'test.source'), n('b', 'test.doubler'), n('c', 'test.sink')], [e('a', 'out', 'b', 'in'), e('b', 'out', 'c', 'in')])
    expect(validateGraph(graph, registry)).toEqual([])
  })

  it('reports unknown node types', () => {
    const errors = validateGraph(g([n('a', 'nope')], []), registry)
    expect(errors[0]).toMatchObject({ code: 'unknown-type', node: 'a' })
  })

  it('reports missing ports and type mismatches', () => {
    const graph = g([n('a', 'test.source'), n('c', 'test.sink')], [e('a', 'zzz', 'c', 'in'), e('a', 'label', 'c', 'in')])
    const codes = validateGraph(graph, registry).map((x) => x.code)
    expect(codes).toContain('unknown-port')
    expect(codes).toContain('type-mismatch')
  })

  it('reports two edges into one input', () => {
    const graph = g([n('a', 'test.source'), n('b', 'test.source'), n('c', 'test.sink')], [e('a', 'out', 'c', 'in'), e('b', 'out', 'c', 'in')])
    expect(validateGraph(graph, registry).map((x) => x.code)).toContain('multiple-inputs')
  })

  it('reports cycles', () => {
    const graph = g([n('a', 'test.doubler'), n('b', 'test.doubler')], [e('a', 'out', 'b', 'in'), e('b', 'out', 'a', 'in')])
    expect(validateGraph(graph, registry).map((x) => x.code)).toContain('cycle')
  })

  it('reports invalid params', () => {
    const graph = g([{ ...n('a', 'test.source'), params: { value: 'x' } }], [])
    expect(validateGraph(graph, registry).map((x) => x.code)).toContain('invalid-params')
  })
})

describe('topoOrder', () => {
  it('orders upstream before downstream regardless of declaration order', () => {
    const graph = g([n('c', 'test.sink'), n('b', 'test.doubler'), n('a', 'test.source')], [e('a', 'out', 'b', 'in'), e('b', 'out', 'c', 'in')])
    expect(topoOrder(graph)).toEqual(['a', 'b', 'c'])
  })
})
