import { describe, expect, it } from 'vitest'
import { validateGraph } from '@singularity/core'
import { EXERCISE_IDS } from '@singularity/core'
import { BUILTIN_RITUALS, registry, BUILTIN_NODES, repCoachGraph, speakCoachGraph, pulseCoachGraph, deskCoachGraph, translateCoachGraph, handsCoachGraph, studyCoachGraph } from '../src'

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

describe('coach graphs', () => {
  for (const exercise of EXERCISE_IDS)
    for (const look of ['particles', 'mirror'] as const)
      it(`rep coach: ${exercise} / ${look} is a valid graph`, () => {
        expect(validateGraph(repCoachGraph({ exercise, look, facing: 'environment', light: true }), registry)).toEqual([])
      })
})

describe('speaking coach graph', () => {
  it('is a valid graph', () => {
    expect(validateGraph(speakCoachGraph({ script: 'Hello there' }), registry)).toEqual([])
  })
  it('pulse coach is a valid graph', () => {
    expect(validateGraph(pulseCoachGraph({ light: true }), registry)).toEqual([])
  })
  for (const mode of ['subtitles', 'conversation'] as const)
    it(`translator (${mode}) is a valid graph`, () => {
      expect(validateGraph(translateCoachGraph({ from: 'en', to: 'ja', locale: 'en-US', mode }), registry)).toEqual([])
    })
  it('hands-free is a valid graph', () => {
    expect(validateGraph(handsCoachGraph({ light: true }), registry)).toEqual([])
  })
  it('study coach is a valid graph with no camera or microphone', () => {
    const graph = studyCoachGraph()
    expect(validateGraph(graph, registry)).toEqual([])
    expect(graph.nodes.some((n) => n.type.startsWith('input.') || n.type.startsWith('audio.') || n.type.startsWith('vision.'))).toBe(false)
  })
  it('desk coach is a valid graph', () => {
    expect(validateGraph(deskCoachGraph(), registry)).toEqual([])
  })
})
