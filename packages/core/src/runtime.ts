import type { Registry } from './define'
import { topoOrder } from './graph'
import type { Graph, GraphEdge, NodeContext, NodeDef, NodeStatus, Services } from './types'

interface Instance {
  def: NodeDef
  type: string
  paramsJson: string
  ctx: NodeContext
  controller: AbortController
  ready: boolean
}

type StatusListener = (nodeId: string, status: NodeStatus) => void

/**
 * Executes a graph. `apply()` diffs against the running graph so unchanged nodes keep their
 * state (cameras stay open, models stay loaded). `tick()` runs every frame.
 */
export class Runtime {
  private instances = new Map<string, Instance>()
  private order: string[] = []
  private edgesFrom = new Map<string, GraphEdge[]>()
  private edgeInto = new Map<string, GraphEdge>()
  private values = new Map<string, unknown>()
  private pins = new Map<string, unknown>()
  private statuses = new Map<string, NodeStatus>()
  private listeners = new Set<StatusListener>()
  private generation = 0

  constructor(private registry: Registry, private services: Services) {}

  async apply(graph: Graph): Promise<void> {
    const gen = ++this.generation
    const nextIds = new Set(graph.nodes.map((n) => n.id))

    for (const [id, inst] of this.instances) {
      const node = graph.nodes.find((n) => n.id === id)
      if (!nextIds.has(id) || !node || node.type !== inst.type) this.destroy(id)
    }

    this.edgesFrom.clear()
    this.edgeInto.clear()
    for (const e of graph.edges) {
      if (!nextIds.has(e.from.node) || !nextIds.has(e.to.node)) continue
      const k = `${e.from.node}:${e.from.port}`
      if (!this.edgesFrom.has(k)) this.edgesFrom.set(k, [])
      this.edgesFrom.get(k)!.push(e)
      this.edgeInto.set(`${e.to.node}:${e.to.port}`, e)
    }
    this.order = topoOrder(graph) ?? graph.nodes.map((n) => n.id)

    const setups: Promise<void>[] = []
    for (const node of graph.nodes) {
      const def = this.registry.get(node.type)
      if (!def) {
        this.setStatus(node.id, { state: 'error', message: `Unknown node type ${node.type}` })
        continue
      }
      const parsed = def.params.safeParse(node.params ?? {})
      const params = parsed.success ? parsed.data : def.params.parse({})
      const paramsJson = JSON.stringify(params)
      const existing = this.instances.get(node.id)
      if (existing) {
        if (existing.paramsJson === paramsJson) continue
        if (def.onParams) {
          const result: { keep: void | boolean } = { keep: true }
          this.safe(node.id, () => {
            result.keep = def.onParams!(existing.ctx, params)
          })
          if (result.keep !== false) {
            existing.paramsJson = paramsJson
            existing.ctx.params = params
            continue
          }
        }
        this.destroy(node.id)
      }
      setups.push(this.create(node.id, def, params, paramsJson, gen))
    }
    await Promise.all(setups)
  }

  private create(id: string, def: NodeDef, params: unknown, paramsJson: string, gen: number): Promise<void> {
    const controller = new AbortController()
    const ctx: NodeContext = {
      id,
      params: params as Record<string, unknown>,
      state: {},
      services: this.services,
      signal: controller.signal,
      emit: (port, value) => {
        if (controller.signal.aborted) return
        this.emit(id, port, value)
      },
      setStatus: (state, message) => {
        if (controller.signal.aborted) return
        this.setStatus(id, { state, message })
      },
    }
    const inst: Instance = { def, type: def.type, paramsJson, ctx, controller, ready: false }
    this.instances.set(id, inst)
    this.setStatus(id, { state: 'loading' })
    const done = () => {
      if (controller.signal.aborted) return
      inst.ready = true
      const cur = this.statuses.get(id)
      if (!cur || cur.state === 'loading') this.setStatus(id, { state: 'ready' })
    }
    try {
      const r = def.setup?.(ctx)
      if (r && typeof (r as Promise<void>).then === 'function') {
        return (r as Promise<void>).then(done, (err) => {
          if (!controller.signal.aborted) this.setStatus(id, { state: 'error', message: errMsg(err) })
        })
      }
      done()
    } catch (err) {
      this.setStatus(id, { state: 'error', message: errMsg(err) })
    }
    void gen
    return Promise.resolve()
  }

  private destroy(id: string) {
    const inst = this.instances.get(id)
    if (!inst) return
    inst.controller.abort()
    try {
      inst.def.dispose?.(inst.ctx)
    } catch (err) {
      console.error(`[singularity] dispose ${id}`, err)
    }
    this.instances.delete(id)
    for (const k of [...this.values.keys()]) if (k.startsWith(`${id}:`)) this.values.delete(k)
    this.statuses.delete(id)
  }

  private emit(nodeId: string, port: string, value: unknown) {
    if (this.pins.has(`${nodeId}:${port}`)) return
    this.route(nodeId, port, value)
  }

  /**
   * Replace an output with a fixed value until unpinned (pass undefined). Whatever the node emits
   * meanwhile is dropped. Used for debugging and to replay recorded inputs in tests.
   */
  pin(nodeId: string, port: string, value: unknown) {
    const k = `${nodeId}:${port}`
    if (value === undefined) {
      this.pins.delete(k)
      return
    }
    this.pins.set(k, value)
    this.route(nodeId, port, value)
  }

  private route(nodeId: string, port: string, value: unknown) {
    this.values.set(`${nodeId}:${port}`, value)
    const edges = this.edgesFrom.get(`${nodeId}:${port}`)
    if (!edges) return
    for (const e of edges) {
      const target = this.instances.get(e.to.node)
      if (!target?.ready || !target.def.onInput) continue
      this.safe(e.to.node, () => target.def.onInput!(target.ctx, e.to.port, value))
    }
  }

  inputsOf(id: string): Record<string, unknown> {
    const inst = this.instances.get(id)
    const out: Record<string, unknown> = {}
    if (!inst) return out
    for (const port of Object.keys(inst.def.inputs ?? {})) {
      const e = this.edgeInto.get(`${id}:${port}`)
      if (e) out[port] = this.values.get(`${e.from.node}:${e.from.port}`)
    }
    return out
  }

  /** Whether an input port has something wired into it. */
  isConnected(id: string, port: string) {
    return this.edgeInto.has(`${id}:${port}`)
  }

  tick(time: number, dt: number) {
    for (const id of this.order) {
      const inst = this.instances.get(id)
      if (!inst?.ready || !inst.def.tick) continue
      if (this.statuses.get(id)?.state === 'error') continue
      this.safe(id, () => inst.def.tick!(inst.ctx, this.inputsOf(id), time, dt))
    }
  }

  private safe(id: string, fn: () => void) {
    try {
      fn()
    } catch (err) {
      console.error(`[singularity] node ${id}`, err)
      this.setStatus(id, { state: 'error', message: errMsg(err) })
    }
  }

  private setStatus(id: string, status: NodeStatus) {
    const prev = this.statuses.get(id)
    if (prev && prev.state === status.state && prev.message === status.message) return
    this.statuses.set(id, status)
    for (const l of this.listeners) l(id, status)
  }

  status(id: string): NodeStatus | undefined {
    return this.statuses.get(id)
  }

  allStatuses() {
    return new Map(this.statuses)
  }

  onStatus(fn: StatusListener) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  state(id: string) {
    return this.instances.get(id)?.ctx.state ?? {}
  }

  value(nodeId: string, port: string) {
    return this.values.get(`${nodeId}:${port}`)
  }

  /** Run one of a node's declared actions. */
  async action(nodeId: string, actionId: string) {
    const inst = this.instances.get(nodeId)
    const action = inst?.def.actions?.find((a) => a.id === actionId)
    if (!inst || !action) return
    try {
      await action.run(inst.ctx)
    } catch (err) {
      this.setStatus(nodeId, { state: 'error', message: errMsg(err) })
    }
  }

  dispose() {
    for (const id of [...this.instances.keys()]) this.destroy(id)
    this.listeners.clear()
  }
}

function errMsg(err: unknown) {
  return err instanceof Error ? err.message : String(err)
}
