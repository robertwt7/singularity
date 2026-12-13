import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { BUILTIN_RITUALS, COACHES } from '@singularity/nodes'
import { navigate } from '../lib/router'
import { shareRitual } from '../lib/share'
import { useStore } from '../store'

/** What a graph can't do with the current keys, in words a visitor understands. */
function useMissing() {
  const graph = useStore((s) => s.graph)
  const caps = useStore((s) => s.caps)
  const types = new Set(graph.nodes.map((n) => n.type))
  const missing: string[] = []
  if (types.has('ai.imagegen') && !caps?.image) missing.push('an image model')
  if (types.has('ai.llm') && !caps?.llm) missing.push('Claude')
  return missing
}

export function Dock() {
  const title = useStore((s) => s.title)
  const tagline = useStore((s) => s.tagline)
  const slug = useStore((s) => s.slug)
  const editorOpen = useStore((s) => s.editorOpen)
  const set = useStore((s) => s.set)
  const missing = useMissing()
  const [sharing, setSharing] = useState(false)

  const pick = (s: string) => navigate({ kind: 'ritual', slug: s })

  return (
    <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col gap-5 p-4 sm:p-6 lg:flex-row lg:items-end lg:justify-between">
      <AnimatePresence mode="wait">
        <motion.div
          key={title}
          className="pointer-events-auto max-w-[40rem]"
          initial={{ opacity: 0, y: 24, filter: 'blur(8px)' }}
          animate={{ opacity: editorOpen ? 0 : 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -12, filter: 'blur(8px)' }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        >
          <h2 className="display text-[clamp(2.6rem,7vw,6rem)] [text-shadow:0_4px_40px_rgb(0_0_0/0.5)]">{title}</h2>
          <p className="mt-3 max-w-[32rem] text-base text-text/80 [font-variation-settings:'wdth'_88]">{tagline}</p>
          {missing.length > 0 && (
            <p className="mt-3 text-sm text-cat-ai">
              This ritual needs {missing.join(' and ')}.{' '}
              <button className="underline underline-offset-4" onClick={() => set({ settingsOpen: true })}>
                Add a key
              </button>{' '}
              or run the GPU sidecar.
            </p>
          )}
        </motion.div>
      </AnimatePresence>

      <nav className="glass pointer-events-auto flex flex-wrap items-center gap-1 self-start rounded-full p-1.5 lg:self-end" aria-label="Rituals">
        {BUILTIN_RITUALS.map((r) => (
          <button key={r.slug} className="btn" aria-pressed={slug === r.slug} onClick={() => pick(r.slug)}>
            {r.title}
          </button>
        ))}
        <span className="mx-1 h-6 w-px bg-line" />
        <CoachMenu />
        <button className="btn" aria-pressed={editorOpen} onClick={() => set({ editorOpen: !editorOpen })}>
          Edit graph <span className="kbd">Tab</span>
        </button>
        <button
          className="btn btn-aura"
          disabled={sharing}
          onClick={async () => {
            setSharing(true)
            await shareRitual().finally(() => setSharing(false))
          }}
        >
          {sharing ? 'Saving…' : 'Share'}
        </button>
      </nav>
    </footer>
  )
}

/** The everyday coaches, one click away from any ritual. */
function CoachMenu() {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        Coaches
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            className="glass absolute bottom-12 right-0 w-72 rounded-[var(--radius-panel)] p-2"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
          >
            {COACHES.map((c) => (
              <li key={c.id}>
                <button
                  className="w-full rounded-xl px-3 py-2.5 text-left hover:bg-white/8"
                  onClick={() => {
                    setOpen(false)
                    navigate({ kind: 'coach', coach: c.id })
                  }}
                >
                  <span className="block font-semibold">{c.title}</span>
                  <span className="block text-sm text-muted">{c.tagline}</span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}
