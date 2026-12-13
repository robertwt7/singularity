import { Handle, Position, type NodeProps } from '@xyflow/react'
import { memo } from 'react'
import { registry } from '@singularity/nodes'
import { useStore } from '../store'
import { CATEGORY_COLOR, PORT_COLOR } from './colors'

const STATE_DOT: Record<string, string> = {
  ready: '#8ff0b4',
  busy: 'var(--aura)',
  loading: '#ffffff',
  'needs-key': '#ffd36a',
  error: '#ff9fae',
  idle: '#9592b5',
}

export const NodeCard = memo(function NodeCard({ id, data, selected }: NodeProps) {
  const def = registry.get(data.nodeType as string)
  const status = useStore((s) => s.statuses[id])
  if (!def) return <div className="glass rounded-xl p-3 text-sm text-cat-fx">Unknown node {String(data.nodeType)}</div>
  const inputs = Object.entries(def.inputs ?? {})
  const outputs = Object.entries(def.outputs ?? {})
  const rows = Math.max(inputs.length, outputs.length)
  const color = CATEGORY_COLOR[def.category]

  return (
    <div
      className="min-w-[190px] rounded-2xl border bg-ink-2/85 text-[0.8rem] shadow-[0_18px_50px_-20px_rgb(0_0_0/0.8)] backdrop-blur-xl"
      style={{ borderColor: selected ? 'var(--aura)' : 'var(--color-line)' }}
    >
      <div className="flex items-center gap-2 rounded-t-2xl px-3 py-2" style={{ background: `color-mix(in oklab, ${color} 16%, transparent)` }}>
        <span className="size-2 rounded-full" style={{ background: color }} />
        <span className="font-semibold tracking-tight">{def.title}</span>
        {def.runtime === 'server' && <span className="rounded-full bg-white/10 px-1.5 text-[0.65rem] text-muted" title="Sends data to a model on the server">model</span>}
        <span
          className={`ml-auto size-2 rounded-full ${status?.state === 'busy' || status?.state === 'loading' ? 'animate-pulse' : ''}`}
          style={{ background: STATE_DOT[status?.state ?? 'idle'] }}
          title={status?.message ?? status?.state}
        />
      </div>
      <div className="relative py-1.5">
        {Array.from({ length: rows }, (_, i) => {
          const inp = inputs[i]
          const out = outputs[i]
          return (
            <div key={i} className="relative flex h-6 items-center justify-between gap-6 px-3">
              <span className="text-text/75">
                {inp && (
                  <>
                    <Handle type="target" position={Position.Left} id={inp[0]} style={{ background: PORT_COLOR[inp[1].type], top: '50%' }} />
                    {inp[1].label ?? inp[0]}
                  </>
                )}
              </span>
              <span className="text-text/75">
                {out && (
                  <>
                    {out[1].label ?? out[0]}
                    <Handle type="source" position={Position.Right} id={out[0]} style={{ background: PORT_COLOR[out[1].type], top: '50%' }} />
                  </>
                )}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
})
