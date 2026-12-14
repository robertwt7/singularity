import type { ReactNode } from 'react'
import { navigate } from '../lib/router'
import { useStore } from '../store'
import { AccountChip } from '../ui/AccountChip'

/** The frame every coach shares: a quiet top bar over the live scene. */
export function CoachTopBar({ children, account = true }: { children?: ReactNode; account?: boolean }) {
  const started = useStore((s) => s.started)
  const editorOpen = useStore((s) => s.editorOpen)
  const set = useStore((s) => s.set)
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-3 p-3 sm:p-5">
      <a
        href={`${import.meta.env.BASE_URL}r/particle-mirror`}
        className="pointer-events-auto flex items-center gap-2.5 rounded-full px-2 py-1 text-[0.95rem] font-semibold [font-variation-settings:'wdth'_85]"
        onClick={(e) => {
          e.preventDefault()
          useStore.getState().set({ editorOpen: false })
          navigate({ kind: 'ritual', slug: 'particle-mirror' })
        }}
      >
        <span className="inline-block size-3.5 rounded-full bg-aura shadow-[0_0_18px_var(--aura)] transition-colors duration-1000" />
        Singularity
      </a>
      <div className="pointer-events-auto flex items-center gap-1">
        {children}
        {started && (
          <button className="btn hidden sm:inline-flex" aria-pressed={editorOpen} onClick={() => set({ editorOpen: !editorOpen })}>
            Open in editor <span className="kbd">Tab</span>
          </button>
        )}
        {account && <AccountChip compact />}
      </div>
    </header>
  )
}

/** A row of mutually exclusive options. */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-1">
      <span className="mr-2 w-16 shrink-0 text-sm text-muted">{label}</span>
      {options.map((o) => (
        <button key={o.value} role="radio" aria-checked={value === o.value} aria-pressed={value === o.value} className="btn h-9 px-3.5" onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function formatTime(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
