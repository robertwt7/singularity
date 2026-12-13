import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from '@xyflow/react'
import { motion } from 'motion/react'
import { useCallback, useMemo } from 'react'
import { canConnect, type Category, type GraphEdge } from '@singularity/core'
import { BUILTIN_NODES, registry } from '@singularity/nodes'
import { useStore } from '../store'
import { CATEGORY_COLOR, CATEGORY_LABEL, PORT_COLOR } from './colors'
import { Inspector } from './Inspector'
import { NodeCard } from './NodeCard'

const nodeTypes = { sing: NodeCard }
const ORDER: Category[] = ['input', 'vision', 'audio', 'ai', 'transform', 'fx', 'output']

function portType(nodeId: string | null, port: string | null | undefined, dir: 'in' | 'out') {
  const node = useStore.getState().graph.nodes.find((n) => n.id === nodeId)
  const def = node && registry.get(node.type)
  return (dir === 'in' ? def?.inputs : def?.outputs)?.[port ?? '']?.type
}

function Palette() {
  const setGraph = useStore((s) => s.setGraph)
  const set = useStore((s) => s.set)
  const flow = useReactFlow()
  const add = (type: string) => {
    const center = flow.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
    const base = type.split('.')[1]
    let id = base
    for (let i = 2; useStore.getState().graph.nodes.some((n) => n.id === id); i++) id = `${base}${i}`
    setGraph((g) => ({ ...g, nodes: [...g.nodes, { id, type, params: {}, position: { x: center.x - 100 + Math.random() * 60, y: center.y - 60 + Math.random() * 60 } }] }))
    set({ selected: id })
  }
  return (
    <div className="flex flex-col gap-5 overflow-y-auto p-4">
      {ORDER.map((cat) => (
        <section key={cat}>
          <h4 className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-muted">
            <span className="size-1.5 rounded-full" style={{ background: CATEGORY_COLOR[cat] }} />
            {CATEGORY_LABEL[cat]}
          </h4>
          <div className="flex flex-col">
            {BUILTIN_NODES.filter((n) => n.category === cat).map((n) => (
              <button key={n.type} className="rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-white/8" onClick={() => add(n.type)} title={n.description}>
                {n.title}
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function Flow() {
  const graph = useStore((s) => s.graph)
  const selected = useStore((s) => s.selected)
  const setGraph = useStore((s) => s.setGraph)
  const set = useStore((s) => s.set)

  const nodes: Node[] = useMemo(
    () => graph.nodes.map((n) => ({ id: n.id, type: 'sing', position: n.position, data: { nodeType: n.type }, selected: n.id === selected })),
    [graph.nodes, selected],
  )
  const edges: Edge[] = useMemo(
    () =>
      graph.edges.map((e) => ({
        id: e.id,
        source: e.from.node,
        sourceHandle: e.from.port,
        target: e.to.node,
        targetHandle: e.to.port,
        animated: true,
        style: { stroke: PORT_COLOR[portType(e.from.node, e.from.port, 'out') ?? 'any'] },
      })),
    [graph.edges],
  )

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      for (const c of changes) {
        if (c.type === 'position' && c.position) {
          const pos = c.position
          setGraph((g) => ({ ...g, nodes: g.nodes.map((n) => (n.id === c.id ? { ...n, position: pos } : n)) }))
        } else if (c.type === 'remove') {
          setGraph((g) => ({ ...g, nodes: g.nodes.filter((n) => n.id !== c.id), edges: g.edges.filter((e) => e.from.node !== c.id && e.to.node !== c.id) }))
        } else if (c.type === 'select' && c.selected) set({ selected: c.id })
      }
    },
    [setGraph, set],
  )

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      const removed = new Set(changes.filter((c) => c.type === 'remove').map((c) => c.id))
      if (removed.size) setGraph((g) => ({ ...g, edges: g.edges.filter((e) => !removed.has(e.id)) }))
    },
    [setGraph],
  )

  const isValidConnection = useCallback((c: Connection | Edge) => {
    const from = portType(c.source, c.sourceHandle, 'out')
    const to = portType(c.target, c.targetHandle, 'in')
    return !!from && !!to && c.source !== c.target && canConnect(from, to)
  }, [])

  const onConnect = useCallback(
    (c: Connection) => {
      if (!c.sourceHandle || !c.targetHandle) return
      const edge: GraphEdge = { id: `${c.source}.${c.sourceHandle}->${c.target}.${c.targetHandle}`, from: { node: c.source, port: c.sourceHandle }, to: { node: c.target, port: c.targetHandle } }
      // An input takes one wire: a new connection replaces the old one.
      setGraph((g) => ({ ...g, edges: [...g.edges.filter((e) => !(e.to.node === c.target && e.to.port === c.targetHandle)), edge] }))
    },
    [setGraph],
  )

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onConnect={onConnect}
      isValidConnection={isValidConnection}
      onPaneClick={() => set({ selected: null })}
      fitView
      fitViewOptions={{ padding: 0.2 }}
      colorMode="dark"
      proOptions={{ hideAttribution: true }}
      deleteKeyCode={['Backspace', 'Delete']}
      minZoom={0.3}
    >
      <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="rgb(200 190 255 / 0.14)" />
      <Controls showInteractive={false} position="bottom-left" />
    </ReactFlow>
  )
}

export function Editor() {
  const title = useStore((s) => s.title)
  const set = useStore((s) => s.set)
  return (
    <motion.div
      className="fixed inset-0 z-30 flex flex-col bg-ink/45 backdrop-blur-[3px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <ReactFlowProvider>
        <motion.div
          className="m-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[var(--radius-panel)] glass sm:m-5"
          initial={{ y: 40, scale: 0.98 }}
          animate={{ y: 0, scale: 1 }}
          exit={{ y: 30, scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 260, damping: 28 }}
        >
          <div className="flex items-center gap-3 border-b border-line px-4 py-2.5">
            <input
              className="min-w-0 flex-1 bg-transparent text-lg font-bold tracking-tight outline-none"
              value={title}
              onChange={(e) => set({ title: e.target.value.slice(0, 80) })}
              aria-label="Ritual title"
            />
            <span className="hidden text-sm text-muted sm:inline">Changes apply live</span>
            <button className="btn h-9" onClick={() => set({ editorOpen: false })}>
              Back to scene <span className="kbd">Tab</span>
            </button>
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-[170px_1fr] lg:grid-cols-[190px_1fr_320px]">
            <div className="min-h-0 overflow-y-auto border-r border-line">
              <Palette />
            </div>
            <div className="min-h-0">
              <Flow />
            </div>
            <div className="hidden min-h-0 overflow-y-auto border-l border-line lg:block">
              <Inspector />
            </div>
          </div>
        </motion.div>
      </ReactFlowProvider>
    </motion.div>
  )
}
