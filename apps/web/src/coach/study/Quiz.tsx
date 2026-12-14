import { useEffect, useRef, useState } from 'react'
import { BLANK, checkNickname, funName, newCard, review, type PublicItem } from '@singularity/nodes/study'
import { useStore } from '../../store'
import { rememberName, savedName } from '../api'
import { flag, FLAG_REASONS, getShared, submitAttempt, type AttemptResult, type FlagReason, type SharedPack } from './api'
import { findBySlug, newPackId, recordReview, savePack } from './store'
import { AiBadge, Panel, pct, Verdict } from './ui'

type Phase = 'intro' | 'answering' | 'results'

/**
 * A shared pack, played from a link with no sign-in. Questions come without answers; the server
 * scores the attempt and only then sends the answers back. No timer and no speed bonus: the board
 * rewards getting it right on the first try.
 */
export function Quiz({ slug, onHome }: { slug: string; onHome: () => void }) {
  const toast = useStore((s) => s.toast)
  const [shared, setShared] = useState<SharedPack | null>(null)
  const [missing, setMissing] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>('intro')
  const [name, setName] = useState(() => savedName() || funName())
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [result, setResult] = useState<AttemptResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const startedAt = useRef(0)

  const load = async () => {
    const res = await getShared(slug)
    if (res.ok) setShared(res.data)
    else setMissing(res.status === 404 ? 'This quiz link does not exist (or it was taken down).' : res.error)
  }
  useEffect(() => {
    void load()
    void findBySlug(slug).then((p) => setSaved(!!p))
  }, [slug])

  if (missing)
    return (
      <Panel label="Quiz not found">
        <h1 className="display text-[clamp(2.4rem,8vw,4.5rem)]">No quiz here</h1>
        <p className="mt-3 text-lg text-text/80">{missing}</p>
        <button className="btn btn-aura mt-6" onClick={onHome}>
          Make your own pack
        </button>
      </Panel>
    )
  if (!shared) return <p className="fixed inset-x-0 bottom-10 z-10 text-center text-sm text-muted">Loading the quiz…</p>

  const items = shared.pack.items
  const nameCheck = checkNickname(name)

  const start = () => {
    if (!nameCheck.ok) return setError(nameCheck.reason ?? 'Pick a nickname.')
    setError(null)
    rememberName(name)
    startedAt.current = Date.now()
    setPhase('answering')
  }

  const submit = async () => {
    setError(null)
    const res = await submitAttempt(slug, { name: name.trim(), answers, durationMs: Date.now() - startedAt.current })
    if (!res.ok) return setError(res.error)
    setResult(res.data)
    setPhase('results')
    void load()
  }

  /** "Save to my reviews": the quiz answers count as the first review of each card. */
  const saveToReviews = async () => {
    if (!result) return
    const now = Date.now()
    const id = newPackId()
    await savePack({ id, pack: result.pack, pages: null, origin: shared.featured ? 'sample' : 'shared', slug, createdAt: now, updatedAt: now }, now)
    for (const r of result.perItem) {
      const { card, entry } = review(newCard(id, r.id, now), r.correct ? 3 : 1, now)
      await recordReview(card, { ...entry, confidence: null, hintsUsed: 0 })
    }
    setSaved(true)
    toast('Saved. These cards will come back when they are due.')
  }

  if (phase === 'intro')
    return (
      <Panel label="Shared quiz" wide>
        <div className="flex flex-wrap items-center gap-3">
          <AiBadge />
          <span className="text-sm text-muted">{shared.author ? `Shared by ${shared.author}` : 'A shared quiz'}</span>
        </div>
        <h1 className="display mt-2 text-[clamp(2.4rem,8vw,5rem)]">{shared.pack.title}</h1>
        <p className="mt-3 text-lg text-text/80">
          {items.length} questions. No timer: take your time, it is your first try that counts on the board.
        </p>
        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_1fr]">
          <div>
            <label className="block max-w-xs">
              <span className="mb-1.5 block text-sm text-muted">Your nickname</span>
              <input className="field text-base" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
            </label>
            {nameCheck.warn && <p className="mt-2 text-sm text-cat-ai">{nameCheck.warn}</p>}
            <button className="btn btn-aura mt-5 h-13 px-7 text-base" onClick={start} disabled={!items.length}>
              {shared.you ? 'Try again (for practice)' : 'Start the quiz'}
            </button>
            {error && (
              <p className="mt-3 text-sm text-cat-fx" role="alert">
                {error}
              </p>
            )}
          </div>
          <Board shared={shared} />
        </div>
      </Panel>
    )

  if (phase === 'answering') {
    const item = items[index]
    const last = index === items.length - 1
    return (
      <Panel label="Quiz question">
        <p className="text-sm text-muted">
          Question {index + 1} of {items.length}
        </p>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
          <div className="h-full bg-aura transition-[width]" style={{ width: `${(index / items.length) * 100}%` }} />
        </div>
        <QuizQuestion item={item} value={answers[item.id] ?? ''} onChange={(v) => setAnswers({ ...answers, [item.id]: v })} />
        <div className="mt-6 flex flex-wrap gap-2">
          {index > 0 && (
            <button className="btn border border-line" onClick={() => setIndex(index - 1)}>
              Back
            </button>
          )}
          <button className="btn btn-aura h-12 px-6 text-base" onClick={() => (last ? void submit() : setIndex(index + 1))}>
            {last ? 'Submit answers' : answers[item.id] ? 'Next' : 'Skip'}
          </button>
        </div>
        {error && (
          <p className="mt-3 text-sm text-cat-fx" role="alert">
            {error}
          </p>
        )}
      </Panel>
    )
  }

  return <Results shared={shared} result={result!} saved={saved} onSave={() => void saveToReviews()} onHome={onHome} slug={slug} />
}

function QuizQuestion({ item, value, onChange }: { item: PublicItem; value: string; onChange: (v: string) => void }) {
  const parts = item.type === 'cloze' ? item.prompt.split(BLANK) : null
  return (
    <div className="mt-6">
      <h2 className="text-[clamp(1.5rem,5vw,2.25rem)] font-bold leading-tight tracking-tight">
        {parts ? (
          <>
            {parts[0]}
            <span className="mx-1 inline-block min-w-16 border-b-2 border-aura" aria-label="blank" />
            {parts.slice(1).join(BLANK)}
          </>
        ) : (
          item.prompt
        )}
      </h2>
      {item.options ? (
        <div role="radiogroup" aria-label="Choices" className="mt-5 grid gap-2">
          {item.options.map((o, i) => (
            <button key={o} role="radio" aria-checked={value === o} aria-pressed={value === o} className="btn h-auto min-h-12 justify-start whitespace-normal rounded-2xl border border-line py-2.5 text-left text-base" onClick={() => onChange(o)}>
              <span className="text-muted" aria-hidden>
                {String.fromCharCode(65 + i)}
              </span>
              {o}
            </button>
          ))}
        </div>
      ) : (
        <input key={item.id} className="field mt-5 text-lg" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Type the missing word" aria-label="Your answer" autoComplete="off" autoFocus />
      )}
    </div>
  )
}

function Board({ shared }: { shared: SharedPack }) {
  return (
    <section aria-labelledby="board" className="glass rounded-[var(--radius-panel)] p-5 sm:p-6">
      <h2 id="board" className="text-xl font-bold tracking-tight">
        {shared.attempts === 0 ? 'No one has tried yet' : `${shared.attempts} ${shared.attempts === 1 ? 'person has' : 'people have'} tried`}
      </h2>
      {shared.attempts > 0 && (
        <>
          <p className="mt-1 text-sm text-muted">Together the class gets {shared.mastery}% right.</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
            <div className="h-full bg-aura" style={{ width: `${shared.mastery}%` }} />
          </div>
          <ol className="mt-4 space-y-1.5">
            {shared.board.map((a, i) => (
              <li key={`${a.name}-${a.createdAt}`} className="flex items-baseline justify-between gap-4">
                <span>
                  <span className="mr-3 inline-block w-5 tabular-nums text-muted">{i + 1}</span>
                  {a.name}
                </span>
                <span className="font-semibold tabular-nums">
                  {a.correct}/{a.total}
                </span>
              </li>
            ))}
          </ol>
          {shared.you && shared.you.rank > shared.board.length && (
            <p className="mt-3 border-t border-line pt-3 text-sm">
              You: #{shared.you.rank}, {shared.you.correct}/{shared.you.total}
            </p>
          )}
        </>
      )}
      <p className="mt-4 text-xs text-muted">First tries only. Boards are cleared after 30 days.</p>
    </section>
  )
}

function Results({ shared, result, saved, onSave, onHome, slug }: { shared: SharedPack; result: AttemptResult; saved: boolean; onSave: () => void; onHome: () => void; slug: string }) {
  const toast = useStore((s) => s.toast)
  const [reporting, setReporting] = useState<string | null>(null)
  const byId = new Map(result.pack.items.map((i) => [i.id, i]))
  const report = async (itemId: string, reason: FlagReason) => {
    setReporting(null)
    const res = await flag(slug, itemId, reason)
    toast(res.ok ? 'Thanks. Questions reported by several people are hidden.' : res.error, res.ok ? 'info' : 'warn')
  }
  return (
    <Panel label="Quiz results" wide>
      <p className="text-lg text-text/80">{result.firstAttempt ? (result.rank === 1 ? 'Top of the board.' : `You are #${result.rank} on the board.`) : 'Practice round (your first try is the one on the board).'}</p>
      <p className="display mt-1 text-[clamp(4rem,14vw,8rem)] tabular-nums [font-variation-settings:'opsz'_96,'wdth'_78]">
        {result.correct}
        <span className="text-[0.3em] font-semibold tracking-normal text-text/70"> of {result.total} right</span>
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <button className="btn btn-aura h-12 px-6" onClick={onSave} disabled={saved}>
          {saved ? 'Saved to your reviews' : 'Save to my reviews'}
        </button>
        <button className="btn h-12 border border-line px-5" onClick={onHome}>
          Make your own pack
        </button>
      </div>
      <p className="mt-2 text-sm text-muted">Saving brings these questions back on a schedule, so they stick. It stays on this device.</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <ol className="space-y-3">
          {result.perItem.map((r, n) => {
            const item = byId.get(r.id)
            return (
              <li key={r.id} className="glass rounded-[var(--radius-panel)] p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold leading-snug">
                    {n + 1}. {item?.prompt.replaceAll(BLANK, '____')}
                  </p>
                </div>
                <div className="mt-2">
                  <Verdict outcome={r.correct ? 'right' : 'wrong'} />
                </div>
                {!r.correct && (
                  <p className="mt-1 text-text/85">
                    {r.given ? <span className="text-muted">You said “{r.given}”. </span> : <span className="text-muted">Skipped. </span>}
                    The answer is <span className="font-semibold">{r.answer}</span>.{r.why ? ` ${r.why}` : ''}
                  </p>
                )}
                {r.explanation && <p className="mt-2 text-sm text-text/75">{r.explanation}</p>}
                <blockquote className="mt-2 border-l-2 border-line pl-3 text-sm text-muted">
                  “{r.quote}” <span className="whitespace-nowrap">(p. {r.page})</span>
                </blockquote>
                <button className="btn -ml-3 mt-1 h-8 text-xs text-muted" onClick={() => setReporting(reporting === r.id ? null : r.id)} aria-expanded={reporting === r.id}>
                  Report this question
                </button>
                {reporting === r.id && (
                  <div className="mt-1 flex flex-wrap gap-1" role="group" aria-label="What is wrong with it?">
                    {FLAG_REASONS.map((f) => (
                      <button key={f.value} className="btn h-8 border border-line px-3 text-xs" onClick={() => void report(r.id, f.value)}>
                        {f.label}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
        <div>
          <Board shared={shared} />
          <p className="mt-4 text-sm text-muted">
            Score {pct(result.correct, result.total)}%. Questions were written by AI from the author’s material; each shows the quote it is based on.
          </p>
        </div>
      </div>
    </Panel>
  )
}
