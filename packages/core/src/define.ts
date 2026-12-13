import type { NodeDef, PortType, Services } from './types'

export function defineNode<P, S extends Services = Services>(def: NodeDef<P, S>): NodeDef<P, S> {
  return { runtime: 'browser', inputs: {}, outputs: {}, ...def }
}

export interface Registry {
  get(type: string): NodeDef | undefined
  all(): NodeDef[]
}

export function createRegistry(defs: NodeDef<any, any>[]): Registry {
  const map = new Map<string, NodeDef>()
  for (const d of defs) map.set(d.type, d as NodeDef)
  return { get: (t) => map.get(t), all: () => [...map.values()] }
}

/** Which output types may feed which input types. An image is a still frame, so it can feed video inputs. */
export function canConnect(from: PortType, to: PortType): boolean {
  if (to === 'any' || from === 'any') return true
  if (from === to) return true
  if (from === 'image' && to === 'video') return true
  if (from === 'trigger' && to === 'number') return true
  return false
}
