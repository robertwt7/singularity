import type { z } from 'zod'

/**
 * Port types flowing between nodes. Values are intentionally loose at the core level;
 * `@singularity/nodes` defines the concrete runtime shapes (see nodes/src/values.ts).
 */
export const PORT_TYPES = ['video', 'image', 'landmarks', 'detections', 'audio', 'text', 'number', 'trigger', 'layer', 'any'] as const
export type PortType = (typeof PORT_TYPES)[number]

export interface PortSpec {
  type: PortType
  label?: string
  description?: string
}

export type Category = 'input' | 'vision' | 'audio' | 'ai' | 'transform' | 'fx' | 'output'
export type NodeRuntimeKind = 'browser' | 'server'

export type NodeStatusState = 'idle' | 'loading' | 'ready' | 'busy' | 'error' | 'needs-key'
export interface NodeStatus {
  state: NodeStatusState
  message?: string
}

export type Services = Record<string, unknown>

export interface NodeContext<P = Record<string, unknown>, S extends Services = Services> {
  readonly id: string
  params: P
  /** Mutable per-instance scratch space. */
  state: Record<string, any>
  services: S
  /** Aborted when the instance is disposed. */
  signal: AbortSignal
  emit(port: string, value: unknown): void
  setStatus(state: NodeStatusState, message?: string): void
}

export type Inputs = Record<string, unknown>

export interface NodeDef<P = any, S extends Services = Services> {
  type: string
  title: string
  category: Category
  description?: string
  runtime?: NodeRuntimeKind
  inputs?: Record<string, PortSpec>
  outputs?: Record<string, PortSpec>
  params: z.ZodType<P, any, any>
  setup?(ctx: NodeContext<P, S>): void | Promise<void>
  /** Called once per frame in topological order with the latest value on each connected input. */
  tick?(ctx: NodeContext<P, S>, inputs: Inputs, time: number, dt: number): void
  /** Called whenever an upstream node emits on a connected input (event semantics). */
  onInput?(ctx: NodeContext<P, S>, port: string, value: unknown): void
  /**
   * If present, param edits call this instead of re-creating the instance.
   * Return `false` to ask for a full re-create anyway (e.g. a resolution change).
   */
  onParams?(ctx: NodeContext<P, S>, params: P): void | boolean
  dispose?(ctx: NodeContext<P, S>): void
  /** Buttons the editor shows on the node (e.g. "Record my voice"). */
  actions?: { id: string; label: string; run(ctx: NodeContext<P, S>): void | Promise<void> }[]
  /** Optional UI (e.g. a React component) — opaque to core. */
  panel?: unknown
}

export interface GraphNode {
  id: string
  type: string
  params: Record<string, unknown>
  position: { x: number; y: number }
}

export interface GraphEdge {
  id: string
  from: { node: string; port: string }
  to: { node: string; port: string }
}

export interface Graph {
  version: 1
  nodes: GraphNode[]
  edges: GraphEdge[]
  meta?: Record<string, unknown>
}
