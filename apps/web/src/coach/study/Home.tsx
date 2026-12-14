import { useRef, useState } from 'react'
import { dueCards, retrievability, SAMPLE_PACKS, type SrsCard } from '@singularity/nodes/study'
import { navigate } from '../../lib/router'
import { useStore } from '../../store'
import { deletePack, exportAll, importAll, inAccount, newPackId, savePack, type LocalPack } from './store'
import { Panel, pct, relativeTime } from './ui'

const ORIGIN_LABEL = { own: 'Yours', shared: 'From a link', sample: 'Sample' } as const

export function Home({
  packs,
  cards,
  onMake,
  onPractice,
  onOpen,
  onChanged,
}: {
  packs: LocalPack[]
  cards: SrsCard[]
  onMake: () => void
  /** null = everything due, across packs. */
  onPractice: (packId: string | null) => void
  onOpen: (packId: string) => void
  onChanged: () => void
}) {
  const toast = useStore((s) => s.toast)
  const signedIn = useStore((s) => !!s.user)
  const importRef = useRef<HTMLInputElement>(null)
  const [confirming, setConfirming] = useState<string | null>(null)
  const now = Date.now()
  const live = new Set(packs.map((p) => p.id))
  const myCards = cards.filter((c) => live.has(c.packId))
  const due = dueCards(myCards, now)
  const next = myCards.filter((c) => c.due > now).sort((a, b) => a.due - b.due)[0]
  const addedSamples = new Set(packs.filter((p) => p.origin === 'sample').map((p) => p.slug))

  const addSample = async (slug: string) => {
    const s = SAMPLE_PACKS.find((x) => x.slug === slug)!
    const t = Date.now()
    // A failed save has already been reported; there is nothing more to do here.
    await savePack({ id: newPackId(), pack: s.pack, pages: s.pages, origin: 'sample', slug: s.slug, createdAt: t, updatedAt: t }, t).then(onChanged, () => {})
  }

  const download = async () => {
    let data
    try {
      data = await exportAll()
    } catch (err) {
      return toast(err instanceof Error ? err.message : 'Couldn’t export.', 'warn')
    }
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `study-packs-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const upload = async (file: File | undefined) => {
    if (!file) return
    try {
      const n = await importAll(JSON.parse(await file.text()))
      toast(`Imported ${n} ${n === 1 ? 'pack' : 'packs'}.`)
      onChanged()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not import that file.', 'warn')
    }
  }

  return (
    <Panel label="Study Packs" wide>
      <h1 className="display text-[clamp(2.8rem,9vw,6.5rem)]">Study Packs</h1>
      <p className="mt-3 max-w-[36rem] text-lg text-text/80 [font-variation-settings:'wdth'_90]">
        Turn your own notes into questions. Answer before you look, check every answer against its page, and come back when the schedule says so.
      </p>

      <div className="mt-8 flex flex-wrap items-end gap-x-10 gap-y-6">
        <div>
          <p
            className="display tabular-nums text-[clamp(6rem,min(30vh,36vw),16rem)] leading-[0.82] [font-variation-settings:'opsz'_96,'wdth'_75]"
            style={{ color: due.length ? 'var(--aura)' : undefined }}
            aria-label={`${due.length} cards due`}
          >
            {due.length}
          </p>
          <p className="mt-2 text-lg text-text/80">
            {due.length ? (due.length === 1 ? 'card due now' : 'cards due now') : next ? `nothing due · next ${relativeTime(next.due, now)}` : 'nothing to review yet'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 pb-2">
          {due.length > 0 && (
            <button className="btn btn-aura h-13 px-7 text-base" onClick={() => onPractice(null)}>
              Review {Math.min(due.length, 20)} now
            </button>
          )}
          <button className={`btn h-13 px-6 text-base ${due.length ? 'border border-line' : 'btn-aura'}`} onClick={onMake}>
            Make a pack
          </button>
        </div>
      </div>

      {packs.length > 0 && (
        <section className="mt-12" aria-labelledby="packs">
          <h2 id="packs" className="text-xl font-bold tracking-tight">
            Your packs
          </h2>
          <ul className="mt-3 space-y-2">
            {packs.map((p) => {
              const mine = myCards.filter((c) => c.packId === p.id)
              const packDue = mine.filter((c) => c.due <= now).length
              const known = mine.filter((c) => c.state === 2 && retrievability(c, now) >= 0.9).length
              return (
                <li key={p.id} className="glass flex flex-col gap-3 rounded-[var(--radius-panel)] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <button className="min-w-0 flex-1 text-left" onClick={() => onOpen(p.id)}>
                    <span className="block text-lg font-semibold leading-snug sm:truncate">{p.pack.title}</span>
                    <span className="text-sm text-muted">
                      {ORIGIN_LABEL[p.origin]} · {p.pack.items.length} questions · {packDue} due · {pct(known, mine.length)}% solid
                    </span>
                  </button>
                  <span className="-ml-1 flex items-center gap-1 sm:ml-0">
                    <button className="btn border border-line" onClick={() => onPractice(p.id)}>
                      Practise
                    </button>
                    {confirming === p.id ? (
                      <>
                        <button
                          className="btn text-cat-fx"
                          onClick={async () => {
                            const ok = await deletePack(p.id).then(() => true, () => false)
                            setConfirming(null)
                            if (ok) onChanged()
                          }}
                        >
                          Delete it
                        </button>
                        <button className="btn" onClick={() => setConfirming(null)}>
                          Keep
                        </button>
                      </>
                    ) : (
                      <button className="btn text-muted" onClick={() => setConfirming(p.id)} aria-label={`Delete ${p.pack.title}`}>
                        Delete
                      </button>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section className="mt-12" aria-labelledby="samples">
        <h2 id="samples" className="text-xl font-bold tracking-tight">
          Try a sample
        </h2>
        <p className="mt-1 text-sm text-muted">No key needed. Practise it, or take it as a class quiz.</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {SAMPLE_PACKS.map((s) => (
            <li key={s.slug} className="glass rounded-[var(--radius-panel)] p-4">
              <p className="font-semibold">{s.pack.title}</p>
              <p className="text-sm text-muted">{s.pack.items.length} questions</p>
              <div className="-ml-3 mt-2 flex flex-wrap">
                <button className="btn" onClick={() => void addSample(s.slug)} disabled={addedSamples.has(s.slug)}>
                  {addedSamples.has(s.slug) ? 'Added' : 'Add to my packs'}
                </button>
                <button className="btn" onClick={() => navigate({ kind: 'pack', slug: s.slug })}>
                  Take the quiz
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <footer className="mt-12 max-w-[36rem] text-sm text-muted">
        {signedIn && inAccount() ? (
          <p>Saved to your account, so your packs and progress follow you to any device where you sign in.</p>
        ) : (
          <p>
            Your packs and progress live on this device only.{' '}
            <a
              href={`${import.meta.env.BASE_URL}signin`}
              className="font-semibold text-text underline underline-offset-4"
              onClick={(e) => {
                e.preventDefault()
                navigate({ kind: 'account', view: 'signin', next: location.pathname })
              }}
            >
              Sign in
            </a>{' '}
            to keep them on every device, or export them to keep a copy.
          </p>
        )}
        <div className="-ml-3 mt-2 flex flex-wrap">
          <button className="btn" onClick={() => void download()} disabled={!packs.length}>
            Export
          </button>
          <button className="btn" onClick={() => importRef.current?.click()}>
            Import
          </button>
          <input ref={importRef} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} onChange={(e) => void upload(e.target.files?.[0])} />
        </div>
      </footer>
    </Panel>
  )
}
