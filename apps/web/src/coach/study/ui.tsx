import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import type { ItemType } from '@singularity/nodes/study'
import type { PDFDocumentProxy } from '../pdf'

/** PDFs opened this session, by local pack id, so a citation can show the real page. Never stored. */
export const openPdfs = new Map<string, PDFDocumentProxy>()

export const TYPE_LABEL: Record<ItemType, string> = { card: 'Recall', mcq: 'Multiple choice', cloze: 'Fill the gap', short: 'Explain' }

/** The scrolling column every Study screen sits in, over the quiet particle scene. */
export function Panel({ children, wide = false, label }: { children: ReactNode; wide?: boolean; label: string }) {
  const reduce = useReducedMotion()
  return (
    <motion.section
      aria-label={label}
      className="fixed inset-0 z-10 overflow-y-auto px-4 pb-16 pt-20 sm:px-10 sm:pt-24"
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
      transition={{ duration: reduce ? 0 : 0.25 }}
    >
      <div className={wide ? 'max-w-[52rem]' : 'max-w-[40rem]'}>{children}</div>
    </motion.section>
  )
}

/** EU AI Act Art. 50: generated content is labelled where it is shown. */
export function AiBadge({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs text-muted ${className}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-cat-ai" />
      AI-generated
    </span>
  )
}

export function CiteButton({ page, onOpen }: { page: number; onOpen?: () => void }) {
  if (!onOpen) return <span className="text-xs text-muted">p. {page}</span>
  return (
    <button className="btn h-7 px-2.5 text-xs text-muted" onClick={onOpen} aria-label={`Show the source on page ${page}`}>
      Source p. {page}
    </button>
  )
}

/** Right or wrong in words and a symbol, never colour alone. */
export function Verdict({ outcome }: { outcome: 'right' | 'partial' | 'wrong' }) {
  const look = {
    right: { mark: '✓', text: 'Right', cls: 'text-cat-transform' },
    partial: { mark: '◐', text: 'Partly right', cls: 'text-cat-ai' },
    wrong: { mark: '✕', text: 'Not quite', cls: 'text-cat-fx' },
  }[outcome]
  return (
    <p className={`flex items-center gap-2 text-xl font-bold ${look.cls}`} role="status">
      <span aria-hidden>{look.mark}</span>
      {look.text}
    </p>
  )
}

export function relativeTime(ms: number, now = Date.now()) {
  const d = ms - now
  if (d <= 0) return 'now'
  if (d < 90_000) return 'in a minute'
  const mins = Math.round(d / 60_000)
  if (mins < 60) return `in ${mins} min`
  const hours = Math.round(mins / 60)
  if (hours < 36) return `in ${hours} h`
  const days = Math.round(hours / 24)
  return days < 60 ? `in ${days} days` : `in ${Math.round(days / 30)} months`
}

export const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0)
