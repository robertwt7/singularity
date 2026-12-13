import { describe, expect, it } from 'vitest'
import { validateGraph } from '@singularity/core'
import { BUILTIN_RITUALS, registry, BUILTIN_NODES } from '../src'

describe('built-in rituals', () => {
  for (const r of BUILTIN_RITUALS) {
    it(`${r.slug} is a valid graph`, () => {
      expect(validateGraph(r.graph, registry)).toEqual([])
    })
  }
})

describe('built-in nodes', () => {
  it('have unique types', () => {
    const types = BUILTIN_NODES.map((n) => n.type)
    expect(new Set(types).size).toBe(types.length)
  })

  it('all have parseable default params', () => {
    for (const n of BUILTIN_NODES) expect(() => n.params.parse({}), n.type).not.toThrow()
  })
})
