import type { Graph } from '@singularity/core'
import { BUILTIN_RITUALS } from '@singularity/nodes'
import { useStore } from '../store'
import { engine } from './engine'

/** Shown behind the entry gate: particles breathing on their own, no camera yet. */
export const IDLE_GRAPH: Graph = {
  version: 1,
  nodes: [
    { id: 'lfo', type: 'transform.lfo', params: { speed: 0.07 }, position: { x: 0, y: 0 } },
    { id: 'particles', type: 'fx.particles', params: { palette: 'aurora', depth: 0.4 }, position: { x: 300, y: 0 } },
    { id: 'stage', type: 'output.stage', params: { bloom: 1.2 }, position: { x: 600, y: 0 } },
  ],
  edges: [
    { id: 'e1', from: { node: 'lfo', port: 'value' }, to: { node: 'particles', port: 'energy' } },
    { id: 'e2', from: { node: 'particles', port: 'layer' }, to: { node: 'stage', port: 'layer1' } },
  ],
}

export const NEW_GRAPH: Graph = {
  version: 1,
  nodes: [
    { id: 'cam', type: 'input.camera', params: {}, position: { x: 0, y: 120 } },
    { id: 'fx', type: 'fx.shader', params: { mode: 'clean' }, position: { x: 320, y: 120 } },
    { id: 'stage', type: 'output.stage', params: {}, position: { x: 640, y: 120 } },
  ],
  edges: [
    { id: 'e1', from: { node: 'cam', port: 'video' }, to: { node: 'fx', port: 'video' } },
    { id: 'e2', from: { node: 'fx', port: 'layer' }, to: { node: 'stage', port: 'layer1' } },
  ],
}

export async function loadRitual(slug: string | 'new') {
  const s = useStore.getState()
  let graph: Graph, title: string, tagline: string
  if (slug === 'new') {
    graph = NEW_GRAPH
    title = 'Untitled ritual'
    tagline = 'Press Tab to wire something new.'
  } else {
    const builtin = BUILTIN_RITUALS.find((r) => r.slug === slug)
    if (builtin) ({ graph, title, tagline } = builtin)
    else {
      const res = await fetch(`${import.meta.env.VITE_API_URL ?? ''}/api/rituals/${slug}`)
      if (!res.ok) {
        s.toast('That ritual link doesn’t exist. Showing Particle Mirror instead.', 'warn')
        return loadRitual('particle-mirror')
      }
      const r = await res.json()
      graph = r.graph
      title = r.title
      tagline = r.description || 'A ritual someone wired together.'
    }
  }
  s.set({ graph: structuredClone(graph), title, tagline, slug: slug === 'new' ? null : slug, selected: null })
  if (useStore.getState().started) engine.apply(useStore.getState().graph, true)
}
