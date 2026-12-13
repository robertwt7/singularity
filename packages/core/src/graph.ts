import { z } from 'zod'
import { canConnect, type Registry } from './define'
import type { Graph } from './types'

export const graphSchema = z.object({
  version: z.literal(1),
  nodes: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        type: z.string().min(1).max(128),
        params: z.record(z.unknown()).default({}),
        position: z.object({ x: z.number(), y: z.number() }),
      }),
    )
    .max(200),
  edges: z
    .array(
      z.object({
        id: z.string().min(1).max(256),
        from: z.object({ node: z.string(), port: z.string() }),
        to: z.object({ node: z.string(), port: z.string() }),
      }),
    )
    .max(1000),
  meta: z.record(z.unknown()).optional(),
})

export type GraphErrorCode = 'unknown-type' | 'unknown-node' | 'unknown-port' | 'type-mismatch' | 'multiple-inputs' | 'cycle' | 'invalid-params' | 'duplicate-id'

export interface GraphError {
  code: GraphErrorCode
  message: string
  node?: string
  edge?: string
}

export function validateGraph(graph: Graph, registry: Registry): GraphError[] {
  const errors: GraphError[] = []
  const byId = new Map(graph.nodes.map((n) => [n.id, n]))
  if (byId.size !== graph.nodes.length) errors.push({ code: 'duplicate-id', message: 'Duplicate node ids' })

  for (const node of graph.nodes) {
    const def = registry.get(node.type)
    if (!def) {
      errors.push({ code: 'unknown-type', node: node.id, message: `Unknown node type "${node.type}"` })
      continue
    }
    const parsed = def.params.safeParse(node.params ?? {})
    if (!parsed.success) errors.push({ code: 'invalid-params', node: node.id, message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') })
  }

  const filled = new Set<string>()
  for (const edge of graph.edges) {
    const from = byId.get(edge.from.node)
    const to = byId.get(edge.to.node)
    if (!from || !to) {
      errors.push({ code: 'unknown-node', edge: edge.id, message: 'Edge references a missing node' })
      continue
    }
    const out = registry.get(from.type)?.outputs?.[edge.from.port]
    const inp = registry.get(to.type)?.inputs?.[edge.to.port]
    if (!registry.get(from.type) || !registry.get(to.type)) continue
    if (!out || !inp) {
      errors.push({ code: 'unknown-port', edge: edge.id, message: `Unknown port ${!out ? edge.from.port : edge.to.port}` })
      continue
    }
    if (!canConnect(out.type, inp.type)) errors.push({ code: 'type-mismatch', edge: edge.id, message: `Cannot connect ${out.type} → ${inp.type}` })
    const key = `${edge.to.node}:${edge.to.port}`
    if (filled.has(key)) errors.push({ code: 'multiple-inputs', edge: edge.id, node: edge.to.node, message: `Input ${edge.to.port} already connected` })
    filled.add(key)
  }

  if (topoOrder(graph) === null) errors.push({ code: 'cycle', message: 'Graph contains a cycle' })
  return errors
}

/** Kahn's algorithm. Stable with respect to declaration order. Returns null on cycles. */
export function topoOrder(graph: Graph): string[] | null {
  const indeg = new Map<string, number>(graph.nodes.map((n) => [n.id, 0]))
  const adj = new Map<string, string[]>(graph.nodes.map((n) => [n.id, []]))
  for (const e of graph.edges) {
    if (!indeg.has(e.from.node) || !indeg.has(e.to.node)) continue
    adj.get(e.from.node)!.push(e.to.node)
    indeg.set(e.to.node, indeg.get(e.to.node)! + 1)
  }
  const queue = graph.nodes.filter((n) => indeg.get(n.id) === 0).map((n) => n.id)
  const order: string[] = []
  while (queue.length) {
    const id = queue.shift()!
    order.push(id)
    for (const next of adj.get(id)!) {
      const d = indeg.get(next)! - 1
      indeg.set(next, d)
      if (d === 0) queue.push(next)
    }
  }
  return order.length === graph.nodes.length ? order : null
}
