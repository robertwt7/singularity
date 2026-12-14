import { useState } from 'react'
import { capPages, cleanPages, MAX_SOURCE_CHARS, notesToPages, sourceChars, type SourcePage } from '@singularity/nodes/study'
import { useStore } from '../../store'
import { Segmented } from '../CoachLayout'
import type { PDFDocumentProxy } from '../pdf'
import { generate, photoToDataUrl, transcribe } from './api'
import { inAccount, newPackId, savePack, type LocalPack } from './store'
import { openPdfs, Panel } from './ui'

type Source = 'pdf' | 'text' | 'photo'
const COUNTS = [10, 15, 20, 30]
const MAX_PHOTOS = 5

export function Make({ onBack, onMade }: { onBack: () => void; onMade: (packId: string, dropped: number) => void }) {
  const caps = useStore((s) => s.caps)
  const set = useStore((s) => s.set)
  const [source, setSource] = useState<Source>('pdf')
  const [title, setTitle] = useState('')
  const [count, setCount] = useState(15)
  const [notes, setNotes] = useState('')
  const [pdf, setPdf] = useState<{ name: string; doc: PDFDocumentProxy; pages: SourcePage[] } | null>(null)
  const [photos, setPhotos] = useState<SourcePage[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const pages: SourcePage[] | null = source === 'pdf' ? (pdf?.pages ?? null) : source === 'text' ? (notes.trim().length >= 40 ? notesToPages(notes) : null) : photos
  const capped = pages ? capPages(cleanPages(pages)) : null
  const hasKey = !!caps?.llm

  const openFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    setBusy('Reading the PDF…')
    try {
      const { openPdf, extractPages } = await import('../pdf')
      const doc = await openPdf(file)
      const raw = await extractPages(doc, (n, total) => setBusy(`Reading page ${n} of ${total}…`))
      const text = cleanPages(raw)
      if (sourceChars(text) < 40) throw new Error('This PDF has no selectable text (it may be scanned). Try Photos instead.')
      setPdf({ name: file.name, doc, pages: text })
      if (!title) setTitle(file.name.replace(/\.pdf$/i, '').slice(0, 80))
    } catch (err) {
      setPdf(null)
      setError(err instanceof Error ? err.message : 'Could not read that PDF.')
    } finally {
      setBusy(null)
    }
  }

  const readPhotos = async (files: FileList | null) => {
    if (!files?.length) return
    setError(null)
    const list = [...files].slice(0, MAX_PHOTOS)
    setBusy(`Reading ${list.length === 1 ? 'the photo' : `${list.length} photos`}…`)
    try {
      const urls = await Promise.all(list.map((f) => photoToDataUrl(f)))
      const res = await transcribe(urls)
      if (!res.ok) throw new Error(res.error)
      setPhotos(res.data.pages)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read those photos.')
    } finally {
      setBusy(null)
    }
  }

  const make = async () => {
    if (!capped?.pages.length) return
    setError(null)
    setBusy('Writing questions… this takes about half a minute.')
    const res = await generate({ pages: capped.pages, title: title.trim() || undefined, count })
    if (!res.ok) {
      setBusy(null)
      return setError(res.error)
    }
    const now = Date.now()
    const local: LocalPack = {
      id: newPackId(),
      pack: {
        v: 1,
        title: res.data.title,
        language: 'en',
        aiGenerated: true,
        generator: { model: res.data.model, at: now },
        source: { kind: source, name: source === 'pdf' ? (pdf?.name ?? '') : source === 'photo' ? 'Photos' : 'Notes', pages: capped.pages.length },
        items: res.data.items,
      },
      pages: capped.pages,
      origin: 'own',
      slug: null,
      createdAt: now,
      updatedAt: now,
    }
    try {
      await savePack(local, now)
    } catch (err) {
      setBusy(null)
      return setError(err instanceof Error ? err.message : 'Couldn’t save the pack.')
    }
    if (source === 'pdf' && pdf) openPdfs.set(local.id, pdf.doc)
    setBusy(null)
    onMade(local.id, res.data.droppedTotal)
  }

  return (
    <Panel label="Make a study pack">
      <button className="btn -ml-3 text-muted" onClick={onBack}>
        ← Back
      </button>
      <h1 className="display mt-2 text-[clamp(2.4rem,8vw,4.5rem)]">Make a pack</h1>
      <p className="mt-3 text-lg text-text/80">Give it your own material. Every question will point to the page it came from.</p>

      {!hasKey && (
        <div className="glass mt-6 rounded-[var(--radius-panel)] p-5" role="note">
          <p className="font-semibold">Making packs needs an Anthropic key.</p>
          <p className="mt-1 text-sm text-muted">The questions are written by Claude using your own key, which stays in this browser. Playing shared quizzes and the sample packs needs no key.</p>
          <button className="btn btn-aura mt-4" onClick={() => set({ settingsOpen: true })}>
            Add a key
          </button>
        </div>
      )}

      <div className="mt-7 space-y-5">
        <Segmented
          label="From"
          value={source}
          onChange={(v) => {
            setSource(v)
            setError(null)
          }}
          options={[
            { value: 'pdf', label: 'PDF' },
            { value: 'text', label: 'Notes' },
            { value: 'photo', label: 'Photos' },
          ]}
        />

        {source === 'pdf' && (
          <label className="glass flex cursor-pointer flex-col items-start gap-1 rounded-[var(--radius-panel)] border-dashed p-5">
            <span className="font-semibold">{pdf ? pdf.name : 'Choose a PDF'}</span>
            <span className="text-sm text-muted">{pdf ? `${pdf.pages.length} pages with text` : 'Lecture notes, a chapter, a handout. It is read in your browser.'}</span>
            <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => void openFile(e.target.files?.[0])} />
          </label>
        )}

        {source === 'text' && (
          <label className="block">
            <span className="mb-1.5 block text-sm text-muted">Paste your notes</span>
            <textarea className="field min-h-56 text-base leading-relaxed" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Paste a few paragraphs or more…" maxLength={MAX_SOURCE_CHARS} />
          </label>
        )}

        {source === 'photo' && (
          <div className="space-y-3">
            <label className="glass flex cursor-pointer flex-col items-start gap-1 rounded-[var(--radius-panel)] border-dashed p-5">
              <span className="font-semibold">{photos ? 'Take or choose different photos' : 'Take or choose photos of pages'}</span>
              <span className="text-sm text-muted">Up to {MAX_PHOTOS}. Claude reads them; you check the text before any questions are written.</span>
              <input type="file" accept="image/*" capture="environment" multiple className="sr-only" disabled={!hasKey} onChange={(e) => void readPhotos(e.target.files)} />
            </label>
            {photos?.map((p, i) => (
              <label key={p.page} className="block">
                <span className="mb-1.5 block text-sm text-muted">Photo {p.page}: check and fix the text</span>
                <textarea
                  className="field min-h-36 text-sm leading-relaxed"
                  value={p.text}
                  onChange={(e) => setPhotos(photos.map((q, j) => (j === i ? { ...q, text: e.target.value } : q)))}
                />
              </label>
            ))}
          </div>
        )}

        <label className="block">
          <span className="mb-1.5 block text-sm text-muted">Title (optional)</span>
          <input className="field text-base" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="Biology, chapter 3" />
        </label>

        <Segmented label="Questions" value={String(count)} onChange={(v) => setCount(Number(v))} options={COUNTS.map((n) => ({ value: String(n), label: String(n) }))} />
      </div>

      {capped && capped.droppedPages > 0 && (
        <p className="mt-4 text-sm text-cat-ai" role="status">
          That is more than one pack can hold. The first {capped.pages.length} pages will be used; {capped.droppedPages} later pages are left out. Make a second pack for the rest.
        </p>
      )}

      <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button className="btn btn-aura h-13 px-7 text-base" disabled={!hasKey || !capped?.pages.length || !!busy} onClick={() => void make()}>
          Make {count} questions
        </button>
        {busy && (
          <p className="text-sm text-muted" role="status" aria-live="polite">
            {busy}
          </p>
        )}
      </div>
      {error && (
        <p className="mt-4 text-sm text-cat-fx" role="alert">
          {error}
        </p>
      )}

      <p className="mt-7 max-w-[34rem] text-sm text-muted">
        {inAccount()
          ? 'Your source pages are sent to Claude to write questions and saved to your account so citations work on every device. Shared packs carry the questions, never your source. Leave out personal details: notes, not people.'
          : 'Your material is sent to Anthropic (Claude) to write the questions, then kept only on this device. Shared packs carry the questions, never your source. Leave out personal details: notes, not people.'}
      </p>
    </Panel>
  )
}
