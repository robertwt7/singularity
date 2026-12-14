import { useEffect, useRef } from 'react'
import { locate, type PackItem, type SourcePage } from '@singularity/nodes/study'
import { Modal } from '../../ui/Modal'
import { renderPage } from '../pdf'
import { openPdfs } from './ui'

/**
 * "Where did this come from?" The cited page with the quote highlighted, so a learner can check the
 * AI rather than trust it. Packs from someone else's link carry no source text, only the quote.
 */
export function SourceView({ item, pages, packId, onClose }: { item: PackItem | null; pages: SourcePage[] | null; packId: string | null; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const mark = useRef<HTMLElement>(null)
  const text = item && pages?.find((p) => p.page === item.page)?.text
  const range = item && text ? locate(item.quote, text) : null
  const pdf = packId ? openPdfs.get(packId) : undefined

  useEffect(() => {
    if (!item || !pdf || !canvas.current) return
    void renderPage(pdf, item.page, canvas.current, Math.min(520, innerWidth - 80), 640).catch(() => {})
  }, [item, pdf])

  useEffect(() => {
    mark.current?.scrollIntoView({ block: 'center' })
  }, [item, range?.[0]])

  return (
    <Modal open={!!item} onClose={onClose} title={item ? `Source, page ${item.page}` : 'Source'}>
      {item && (
        <div className="max-h-[65dvh] space-y-4 overflow-y-auto pr-1">
          {pdf && <canvas ref={canvas} className="mx-auto rounded-lg bg-white" aria-label={`Page ${item.page} of the PDF`} />}
          {text && range ? (
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-text/75">
              {text.slice(0, range[0])}
              <mark ref={mark} className="rounded bg-aura/30 px-0.5 text-text underline decoration-aura decoration-2 underline-offset-4">
                {text.slice(range[0], range[1])}
              </mark>
              {text.slice(range[1])}
            </p>
          ) : (
            <>
              <blockquote className="border-l-2 border-aura pl-4 text-lg leading-snug">“{item.quote}”</blockquote>
              <p className="text-sm text-muted">
                {pages ? 'The quote is checked against this page when the pack is made.' : 'The source text stays with whoever made this pack; only the quote travels with it.'}
              </p>
            </>
          )}
        </div>
      )}
    </Modal>
  )
}
