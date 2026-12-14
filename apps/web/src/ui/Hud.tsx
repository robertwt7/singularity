import { registry } from '@singularity/nodes'
import { useStore } from '../store'
import { AccountChip } from './AccountChip'

const TONE: Record<string, string> = {
  loading: 'bg-white/10',
  busy: 'bg-white/10',
  'needs-key': 'bg-cat-ai/20 text-cat-ai',
  error: 'bg-cat-fx/20 text-cat-fx',
}

export function Hud() {
  const statuses = useStore((s) => s.statuses)
  const graph = useStore((s) => s.graph)
  const set = useStore((s) => s.set)
  const chips = graph.nodes
    .map((n) => ({ node: n, status: statuses[n.id] }))
    .filter(({ status }) => status && status.state !== 'ready' && status.state !== 'idle')

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-4 p-4 sm:p-6">
      <div className="pointer-events-auto flex items-center gap-2.5 text-[0.95rem] font-semibold [font-variation-settings:'wdth'_85]">
        <span className="relative inline-block size-3.5 rounded-full bg-aura shadow-[0_0_18px_var(--aura)] transition-colors duration-1000" />
        Singularity
      </div>
      <div className="pointer-events-auto flex max-w-[60vw] flex-wrap justify-end gap-2">
        {chips.map(({ node, status }) => {
          const def = registry.get(node.type)
          const clickable = status!.state === 'needs-key'
          return (
            <button
              key={node.id}
              disabled={!clickable}
              onClick={() => clickable && set({ settingsOpen: true })}
              className={`glass flex items-center gap-2 rounded-full px-3 py-1.5 text-xs ${TONE[status!.state] ?? ''} ${clickable ? 'cursor-pointer' : 'cursor-default'}`}
            >
              {(status!.state === 'loading' || status!.state === 'busy') && <span className="size-1.5 animate-pulse rounded-full bg-current" />}
              <span className="font-semibold">{def?.title ?? node.type}</span>
              <span className="opacity-80">{status!.message ?? (status!.state === 'loading' ? 'loading model…' : status!.state)}</span>
            </button>
          )
        })}
        <button className="btn glass h-9 text-sm" onClick={() => set({ settingsOpen: true })}>
          Keys
        </button>
        <AccountChip />
      </div>
    </header>
  )
}
