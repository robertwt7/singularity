import { useEffect, useRef, useState } from 'react'
import { BLANK, autoScore, review, toGrade, type Confidence, type Outcome, type PackItem, type SrsCard } from '@singularity/nodes/study'
import { useStore } from '../../store'
import { saveSession } from '../api'
import { useSpeech } from '../hooks'
import { flag, FLAG_REASONS, grade, type FlagReason, type Graded } from './api'
import { getPack, recordReview, savePack, type LocalPack } from './store'
import { SourceView } from './SourceView'
import { AiBadge, CiteButton, Panel, pct, relativeTime, TYPE_LABEL, Verdict } from './ui'

export interface QueueEntry {
  local: LocalPack
  item: PackItem
  card: SrsCard
}

interface Answered {
  outcome: Outcome
  revealed: boolean
  graded?: Graded
  /** The model's verdict was overridden by the learner. */
  overridden?: boolean
  /** Waiting for the learner to judge themselves (recall cards, or no key for short answers). */
  selfCheck?: boolean
}

const CONFIDENCE: { value: Confidence; label: string }[] = [
  { value: 'guess', label: 'Guessing' },
  { value: 'unsure', label: 'Fairly sure' },
  { value: 'sure', label: 'Sure' },
]

/**
 * Practice: recall before reveal, a confidence tap, hints before answers, then FSRS schedules the
 * card. Seeing the answer counts as "Again"; nothing is marked wrong without a one-tap override.
 */
export function Practice({ queue, title, onDone }: { queue: QueueEntry[]; title: string; onDone: (summary: { right: number; total: number; nextDue: number | null }) => void }) {
  const caps = useStore((s) => s.caps)
  const toast = useStore((s) => s.toast)
  const speech = useSpeech()
  const [index, setIndex] = useState(0)
  const [given, setGiven] = useState('')
  const [hints, setHints] = useState(0)
  const [confidence, setConfidence] = useState<Confidence | null>(null)
  const [answered, setAnswered] = useState<Answered | null>(null)
  const [busy, setBusy] = useState(false)
  const [source, setSource] = useState<PackItem | null>(null)
  const [reporting, setReporting] = useState(false)
  const results = useRef<{ right: boolean; due: number }[]>([])
  const startedAt = useRef(Date.now())
  const inputRef = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null)

  const entry = queue[index]
  const item = entry?.item

  useEffect(() => {
    setGiven('')
    setHints(0)
    setConfidence(null)
    setAnswered(null)
    setReporting(false)
    inputRef.current?.focus()
  }, [index])

  if (!entry) return null

  const check = async () => {
    if (item.type === 'mcq' || item.type === 'cloze') {
      const right = autoScore(item, given) === true
      return setAnswered({ outcome: right ? 'right' : 'wrong', revealed: false })
    }
    if (item.type === 'short' && item.rubric?.length && caps?.llm && given.trim()) {
      setBusy(true)
      const res = await grade({ prompt: item.prompt, answer: item.answer, rubric: item.rubric, quote: item.quote, response: given })
      setBusy(false)
      if (res.ok) {
        const outcome: Outcome = res.data.verdict === 'correct' ? 'right' : res.data.verdict === 'partial' ? 'partial' : 'wrong'
        return setAnswered({ outcome, revealed: false, graded: res.data })
      }
      toast(`${res.error} Check it yourself instead.`, 'warn')
    }
    setAnswered({ outcome: 'right', revealed: false, selfCheck: true })
  }

  const reveal = () => setAnswered({ outcome: 'wrong', revealed: true })

  const next = async (final: Answered) => {
    const g = toGrade({ outcome: final.outcome, confidence: confidence ?? 'unsure', hintsUsed: hints, revealed: final.revealed })
    const now = Date.now()
    const { card, entry: log } = review(entry.card, g, now)
    await recordReview(card, { ...log, confidence, hintsUsed: hints })
    results.current.push({ right: final.outcome === 'right' && !final.revealed && hints === 0, due: card.due })
    if (index + 1 < queue.length) setIndex(index + 1)
    else finish()
  }

  const finish = () => {
    const r = results.current
    const right = r.filter((x) => x.right).length
    const nextDue = r.length ? Math.min(...r.map((x) => x.due)) : null
    void saveSession({
      kind: 'study',
      detail: title.slice(0, 40),
      value: right,
      score: pct(right, r.length),
      durationMs: Date.now() - startedAt.current,
      data: { total: r.length },
    })
    onDone({ right, total: r.length, nextDue })
  }

  const report = async (reason: FlagReason) => {
    setReporting(false)
    const local = (await getPack(entry.local.id)) ?? entry.local
    if (local.slug && local.origin !== 'own') {
      const res = await flag(local.slug, item.id, reason)
      if (!res.ok) toast(res.error, 'warn')
    }
    await savePack({ ...local, pack: { ...local.pack, items: local.pack.items.filter((i) => i.id !== item.id) }, updatedAt: Date.now() })
    toast(local.origin === 'own' ? 'Removed from your pack.' : 'Thanks. Reported and removed from your reviews.')
    results.current.push({ right: false, due: Infinity })
    if (index + 1 < queue.length) setIndex(index + 1)
    else finish()
  }

  const prompt = item.type === 'cloze' ? item.prompt.split(BLANK) : null
  const canCheck = !!confidence && (item.type === 'card' || given.trim().length > 0)

  return (
    <Panel label="Practice">
      <div className="flex items-center justify-between gap-3 text-sm text-muted">
        <span>
          {index + 1} of {queue.length} · {entry.local.pack.title}
        </span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
        <div className="h-full bg-aura transition-[width]" style={{ width: `${(index / queue.length) * 100}%` }} />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-text/80">{TYPE_LABEL[item.type]}</span>
        <AiBadge />
        {speech.on && (
          <button className="btn h-7 px-2.5 text-xs text-muted" onClick={() => speech.say(item.prompt.replaceAll(BLANK, 'blank'))}>
            Read aloud
          </button>
        )}
      </div>

      <h2 className="mt-3 text-[clamp(1.5rem,5vw,2.25rem)] font-bold leading-tight tracking-tight">
        {prompt ? (
          <>
            {prompt[0]}
            <span className="mx-1 inline-block min-w-16 border-b-2 border-aura" aria-label="blank" />
            {prompt.slice(1).join(BLANK)}
          </>
        ) : (
          item.prompt
        )}
      </h2>

      {!answered && (
        <div className="mt-6 space-y-5">
          {item.type === 'mcq' && (
            <div role="radiogroup" aria-label="Choices" className="grid gap-2">
              {item.options!.map((o, i) => (
                <button key={o.text} role="radio" aria-checked={given === o.text} aria-pressed={given === o.text} className="btn h-auto min-h-12 justify-start whitespace-normal rounded-2xl border border-line py-2.5 text-left text-base" onClick={() => setGiven(o.text)}>
                  <span className="text-muted" aria-hidden>
                    {String.fromCharCode(65 + i)}
                  </span>
                  {o.text}
                </button>
              ))}
            </div>
          )}
          {item.type === 'cloze' && (
            <input
              ref={(el) => {
                inputRef.current = el
              }}
              className="field text-lg"
              value={given}
              onChange={(e) => setGiven(e.target.value)}
              placeholder="Type the missing word"
              aria-label="Your answer"
              autoComplete="off"
              onKeyDown={(e) => e.key === 'Enter' && canCheck && void check()}
            />
          )}
          {(item.type === 'card' || item.type === 'short') && (
            <textarea
              ref={(el) => {
                inputRef.current = el
              }}
              className="field min-h-28 text-base"
              value={given}
              onChange={(e) => setGiven(e.target.value)}
              placeholder={item.type === 'card' ? 'Type what you remember, or just recall it in your head' : 'Explain in your own words'}
              aria-label="Your answer"
            />
          )}

          {hints > 0 && (
            <ol className="space-y-1.5 text-text/85">
              {item.hints.slice(0, hints).map((h, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-muted">Hint {i + 1}.</span> {h}
                </li>
              ))}
            </ol>
          )}

          <div>
            <p className="mb-2 text-sm text-muted">How sure are you?</p>
            <div role="radiogroup" aria-label="How sure are you?" className="flex flex-wrap gap-1">
              {CONFIDENCE.map((c) => (
                <button key={c.value} role="radio" aria-checked={confidence === c.value} aria-pressed={confidence === c.value} className="btn h-9 border border-line px-3.5" onClick={() => setConfidence(c.value)}>
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button className="btn btn-aura h-12 px-6 text-base" disabled={!canCheck || busy} onClick={() => void check()}>
              {busy ? 'Checking…' : item.type === 'card' ? 'Show answer' : 'Check'}
            </button>
            {hints < item.hints.length ? (
              <button className="btn text-muted" onClick={() => setHints(hints + 1)}>
                {hints === 0 ? 'Hint' : 'Another hint'}
              </button>
            ) : (
              <button className="btn text-muted" onClick={reveal}>
                I don’t know, show me
              </button>
            )}
          </div>
          {!confidence && given.trim() && <p className="text-sm text-muted">Tap how sure you are first: it helps schedule the next review.</p>}
        </div>
      )}

      {answered && (
        <div className="mt-6 space-y-4">
          {answered.selfCheck ? (
            <p className="text-lg font-semibold">Compare with the answer. How did you do?</p>
          ) : (
            <Verdict outcome={answered.revealed ? 'wrong' : answered.outcome} />
          )}

          {item.type === 'mcq' && given && answered.outcome === 'wrong' && !answered.revealed && (
            <p className="text-text/85">
              <span className="text-muted">You chose “{given}”.</span> {item.options!.find((o) => o.text === given)?.why}
            </p>
          )}

          <div className="glass rounded-[var(--radius-panel)] p-5">
            <p className="text-sm text-muted">Answer</p>
            <p className="mt-1 text-xl font-semibold leading-snug">{item.answer}</p>
            {item.rubric && (answered.selfCheck || answered.graded) && (
              <ul className="mt-3 space-y-1 text-sm">
                {item.rubric.map((r, i) => (
                  <li key={r} className="flex gap-2">
                    <span aria-hidden className={answered.graded ? (answered.graded.met[i] ? 'text-cat-transform' : 'text-cat-fx') : 'text-muted'}>
                      {answered.graded ? (answered.graded.met[i] ? '✓' : '✕') : '•'}
                    </span>
                    <span>
                      {r}
                      {answered.graded && <span className="sr-only">{answered.graded.met[i] ? ' (met)' : ' (missing)'}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {answered.graded?.feedback && <p className="mt-3 text-text/85">{answered.graded.feedback}</p>}
            {item.explanation && <p className="mt-3 text-text/75">{item.explanation}</p>}
            <blockquote className="mt-3 border-l-2 border-line pl-3 text-sm text-muted">“{item.quote}”</blockquote>
            <div className="-ml-2.5 mt-2">
              <CiteButton page={item.page} onOpen={() => setSource(item)} />
            </div>
          </div>

          {answered.selfCheck ? (
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-aura h-12 px-6" onClick={() => void next({ outcome: 'right', revealed: false })}>
                Got it
              </button>
              <button className="btn h-12 border border-line px-5" onClick={() => void next({ outcome: 'partial', revealed: false })}>
                Partly
              </button>
              <button className="btn h-12 border border-line px-5" onClick={() => void next({ outcome: 'wrong', revealed: false })}>
                Missed it
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn btn-aura h-12 px-6" onClick={() => void next(answered)} autoFocus>
                {index + 1 < queue.length ? 'Next' : 'Finish'}
              </button>
              {!answered.revealed && answered.outcome !== 'right' && (
                <button className="btn text-muted" onClick={() => void next({ ...answered, outcome: 'right', overridden: true })}>
                  I was right
                </button>
              )}
              <button className="btn text-muted" onClick={() => setReporting(!reporting)} aria-expanded={reporting}>
                Report a bad question
              </button>
            </div>
          )}
          {reporting && (
            <div className="flex flex-wrap gap-1" role="group" aria-label="What is wrong with it?">
              {FLAG_REASONS.map((r) => (
                <button key={r.value} className="btn h-9 border border-line px-3 text-sm" onClick={() => void report(r.value)}>
                  {r.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <SourceView item={source} pages={entry.local.pages} packId={entry.local.id} onClose={() => setSource(null)} />
    </Panel>
  )
}

export function PracticeDone({ summary, onHome, onAgain }: { summary: { right: number; total: number; nextDue: number | null }; onHome: () => void; onAgain?: () => void }) {
  return (
    <Panel label="Practice finished">
      <p className="text-lg text-text/80">Session done.</p>
      <p className="display mt-1 text-[clamp(4rem,14vw,8rem)] tabular-nums [font-variation-settings:'opsz'_96,'wdth'_78]">
        {summary.right}
        <span className="text-[0.3em] font-semibold tracking-normal text-text/70"> of {summary.total} on the first try</span>
      </p>
      <p className="mt-3 text-text/80">
        {summary.nextDue && Number.isFinite(summary.nextDue)
          ? `The next card comes back ${relativeTime(summary.nextDue)}. Cards you missed return sooner; cards you knew come back later.`
          : 'Nothing scheduled yet.'}
      </p>
      <div className="mt-7 flex flex-wrap gap-2">
        <button className="btn btn-aura h-12 px-6" onClick={onHome}>
          Done
        </button>
        {onAgain && (
          <button className="btn h-12 border border-line px-5" onClick={onAgain}>
            Keep going
          </button>
        )}
      </div>
    </Panel>
  )
}
