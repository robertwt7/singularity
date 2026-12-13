import { registry } from '@singularity/nodes'
import { engine } from '../engine/engine'
import { fieldsOf, type Field } from '../lib/zodfields'
import { useStore } from '../store'
import { CATEGORY_COLOR } from './colors'

function FieldInput({ field, value, onChange }: { field: Field; value: unknown; onChange: (v: unknown) => void }) {
  if (field.kind === 'number')
    return (
      <div className="flex items-center gap-3">
        <input type="range" className="flex-1" min={field.min} max={field.max} step={field.step} value={Number(value)} onChange={(e) => onChange(Number(e.target.value))} aria-label={field.label} />
        <span className="w-12 text-right tabular-nums text-muted">{Number(value).toFixed(field.step >= 1 ? 0 : 2)}</span>
      </div>
    )
  if (field.kind === 'enum')
    return (
      <div className="flex flex-wrap gap-1">
        {field.options.map((o) => (
          <button key={o} className="btn h-7 px-2.5 text-xs" aria-pressed={value === o} onClick={() => onChange(o)}>
            {o}
          </button>
        ))}
      </div>
    )
  if (field.kind === 'boolean')
    return (
      <button className="btn h-7 px-2.5 text-xs" aria-pressed={!!value} onClick={() => onChange(!value)}>
        {value ? 'On' : 'Off'}
      </button>
    )
  return field.multiline ? (
    <textarea className="field min-h-24 resize-y" value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} aria-label={field.label} />
  ) : (
    <input className="field" value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} aria-label={field.label} />
  )
}

export function Inspector() {
  const selected = useStore((s) => s.selected)
  const node = useStore((s) => s.graph.nodes.find((n) => n.id === s.selected))
  const status = useStore((s) => (s.selected ? s.statuses[s.selected] : undefined))
  const setGraph = useStore((s) => s.setGraph)
  const set = useStore((s) => s.set)
  if (!selected || !node) {
    return <p className="p-5 text-sm leading-relaxed text-muted">Select a node to tune it. Drag from an output dot to an input dot to wire two nodes; colours show which ports fit together.</p>
  }
  const def = registry.get(node.type)!
  const params = def.params.parse(node.params ?? {}) as Record<string, unknown>
  const update = (key: string, value: unknown) =>
    setGraph((g) => ({ ...g, nodes: g.nodes.map((n) => (n.id === node.id ? { ...n, params: { ...n.params, [key]: value } } : n)) }))
  const remove = () => {
    setGraph((g) => ({ ...g, nodes: g.nodes.filter((n) => n.id !== node.id), edges: g.edges.filter((e) => e.from.node !== node.id && e.to.node !== node.id) }))
    set({ selected: null })
  }

  return (
    <div className="flex flex-col gap-5 p-5">
      <div>
        <div className="flex items-center gap-2">
          <span className="size-2.5 rounded-full" style={{ background: CATEGORY_COLOR[def.category] }} />
          <h3 className="text-xl font-bold tracking-tight">{def.title}</h3>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">{def.description}</p>
        {status?.message && <p className={`mt-2 text-sm ${status.state === 'error' ? 'text-cat-fx' : status.state === 'needs-key' ? 'text-cat-ai' : 'text-text/80'}`}>{status.message}</p>}
      </div>
      {fieldsOf(def.params).map((f) => (
        <label key={f.key} className="flex flex-col gap-2 text-sm">
          <span>{f.label}</span>
          <FieldInput field={f} value={params[f.key]} onChange={(v) => update(f.key, v)} />
        </label>
      ))}
      {def.actions?.length ? (
        <div className="flex flex-wrap gap-2">
          {def.actions.map((a) => (
            <button key={a.id} className="btn glass h-9 text-sm" onClick={() => engine.action(node.id, a.id)}>
              {a.label}
            </button>
          ))}
        </div>
      ) : null}
      <button className="btn h-9 self-start text-sm text-cat-fx" onClick={remove}>
        Remove node
      </button>
    </div>
  )
}
