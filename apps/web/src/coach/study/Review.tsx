import { useState } from 'react'
import { checkNickname, funName, ItemSchema, QUIZ_TYPES, type PackItem } from '@singularity/nodes/study'
import { shareOrigin } from '../../lib/router'
import { useStore } from '../../store'
import { rememberName, savedName } from '../api'
import { publish } from './api'
import { savePack, type LocalPack } from './store'
import { SourceView } from './SourceView'
import { AiBadge, CiteButton, Panel, TYPE_LABEL } from './ui'

/** Look over a pack, fix or delete questions, then practise or share it as a class quiz. */
export function Review({ local, dropped, onBack, onPractice, onChange }: { local: LocalPack; dropped: number; onBack: () => void; onPractice: () => void; onChange: (p: LocalPack) => void }) {
  const caps = useStore((s) => s.caps)
  const toast = useStore((s) => s.toast)
  const set = useStore((s) => s.set)
  const [editing, setEditing] = useState<string | null>(null)
  const [source, setSource] = useState<PackItem | null>(null)
  const [name, setName] = useState(() => savedName() || funName())
  const [sharing, setSharing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const items = local.pack.items
  const quizCount = items.filter((i) => QUIZ_TYPES.includes(i.type)).length
  const nameCheck = checkNickname(name)

  const update = async (next: PackItem[]) => {
    // A published pack is immutable: editing it means the next share is a new version.
    const updated: LocalPack = { ...local, pack: { ...local.pack, items: next }, updatedAt: Date.now(), ...(local.origin === 'own' && local.slug ? { slug: null, parentSlug: local.slug } : {}) }
    await savePack(updated)
    onChange(updated)
  }

  const link = (slug: string) => `${shareOrigin()}/s/${slug}`
  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      toast(`Quiz link copied: ${url}`)
    } catch {
      toast(`Send this link: ${url}`)
    }
  }

  const share = async () => {
    if (local.slug) return copy(link(local.slug))
    if (!nameCheck.ok) return setError(nameCheck.reason ?? 'Pick a nickname.')
    setError(null)
    setSharing(true)
    rememberName(name)
    const res = await publish(local.pack, name.trim(), local.parentSlug ?? undefined)
    setSharing(false)
    if (!res.ok) return setError(res.error)
    const updated = { ...local, slug: res.data.slug, updatedAt: Date.now() }
    await savePack(updated)
    onChange(updated)
    void copy(link(res.data.slug))
  }

  return (
    <Panel label="Review your pack" wide>
      <button className="btn -ml-3 text-muted" onClick={onBack}>
        ← All packs
      </button>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <AiBadge />
        <span className="text-sm text-muted">
          {items.length} questions from {local.pack.source.name || 'your material'}
        </span>
      </div>
      <h1 className="display mt-2 text-[clamp(2.2rem,7vw,4rem)]">{local.pack.title}</h1>
      {dropped > 0 && (
        <p className="mt-3 text-text/80" role="status">
          {dropped} {dropped === 1 ? 'question was' : 'questions were'} left out because {dropped === 1 ? 'its quote' : 'their quotes'} could not be found in your material, or the choices gave the answer away.
        </p>
      )}
      <p className="mt-3 text-text/80">AI makes mistakes. Skim the questions, fix anything wrong, then practise.</p>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button className="btn btn-aura h-12 px-6 text-base" onClick={onPractice} disabled={!items.length}>
          Practise now
        </button>
      </div>

      <ol className="mt-8 space-y-3">
        {items.map((item, n) => (
          <li key={item.id} className="glass rounded-[var(--radius-panel)] p-4 sm:p-5">
            {editing === item.id ? (
              <ItemEditor
                item={item}
                onCancel={() => setEditing(null)}
                onSave={async (next) => {
                  await update(items.map((i) => (i.id === item.id ? next : i)))
                  setEditing(null)
                }}
              />
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
                  <span>
                    {n + 1}. {TYPE_LABEL[item.type]}
                  </span>
                  <span className="-mr-2 flex items-center">
                    <CiteButton page={item.page} onOpen={() => setSource(item)} />
                    <button className="btn h-7 px-2.5 text-xs" onClick={() => setEditing(item.id)}>
                      Edit
                    </button>
                    <button className="btn h-7 px-2.5 text-xs" onClick={() => void update(items.filter((i) => i.id !== item.id))} aria-label={`Delete question ${n + 1}`}>
                      Delete
                    </button>
                  </span>
                </div>
                <p className="mt-1.5 text-lg font-semibold leading-snug">{item.prompt}</p>
                {item.options ? (
                  <ul className="mt-2 space-y-0.5 text-sm">
                    {item.options.map((o) => (
                      <li key={o.text} className={o.correct ? 'font-semibold' : 'text-text/70'}>
                        {o.correct ? '✓ ' : '· '}
                        {o.text}
                        {o.correct && <span className="sr-only"> (correct)</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-text/75">{item.answer}</p>
                )}
              </>
            )}
          </li>
        ))}
      </ol>

      <section className="glass mt-8 rounded-[var(--radius-panel)] p-5 sm:p-6" aria-labelledby="share-heading">
        <h2 id="share-heading" className="text-xl font-bold tracking-tight">
          Challenge your class
        </h2>
        {local.slug ? (
          <>
            <p className="mt-1 text-text/80">Anyone with the link can take the quiz, no sign-up. Their first try goes on the board.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn btn-aura" onClick={() => void copy(link(local.slug!))}>
                Copy the quiz link
              </button>
              <a className="btn border border-line" href={`${import.meta.env.BASE_URL}s/${local.slug}`}>
                Open it
              </a>
            </div>
          </>
        ) : quizCount < 3 ? (
          <p className="mt-1 text-muted">A shared quiz needs at least three multiple-choice or fill-the-gap questions.</p>
        ) : local.origin !== 'own' ? (
          <p className="mt-1 text-muted">Only packs you made can be shared.</p>
        ) : (
          <>
            <p className="mt-1 text-text/80">
              Shares the {quizCount} multiple-choice and fill-the-gap questions as a quiz with a leaderboard. Only the questions are shared, never your material. It is checked for safety first.
            </p>
            <label className="mt-4 block max-w-xs">
              <span className="mb-1.5 block text-sm text-muted">Your nickname on the board</span>
              <input className="field text-base" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
            </label>
            {nameCheck.warn && <p className="mt-2 text-sm text-cat-ai">{nameCheck.warn}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {caps?.llm ? (
                <button className="btn btn-aura" onClick={() => void share()} disabled={sharing || !nameCheck.ok}>
                  {sharing ? 'Checking and sharing…' : 'Share as a quiz'}
                </button>
              ) : (
                <button className="btn btn-aura" onClick={() => set({ settingsOpen: true })}>
                  Add a key to share
                </button>
              )}
            </div>
          </>
        )}
        {error && (
          <p className="mt-3 text-sm text-cat-fx" role="alert">
            {error}
          </p>
        )}
      </section>

      <SourceView item={source} pages={local.pages} packId={local.id} onClose={() => setSource(null)} />
    </Panel>
  )
}

function ItemEditor({ item, onSave, onCancel }: { item: PackItem; onSave: (next: PackItem) => Promise<void>; onCancel: () => void }) {
  const [draft, setDraft] = useState(item)
  const [error, setError] = useState<string | null>(null)
  const field = (key: 'prompt' | 'answer' | 'explanation', label: string, rows = 2) => (
    <label className="block">
      <span className="mb-1 block text-sm text-muted">{label}</span>
      <textarea className="field text-base" rows={rows} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
    </label>
  )
  const save = () => {
    const parsed = ItemSchema.safeParse(draft)
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Something is missing.')
    void onSave(parsed.data)
  }
  return (
    <div className="space-y-3">
      {field('prompt', 'Question')}
      {draft.options ? (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm text-muted">Choices (pick the right one)</legend>
          {draft.options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="radio"
                name={`correct-${item.id}`}
                checked={o.correct}
                aria-label={`Choice ${i + 1} is correct`}
                onChange={() => setDraft({ ...draft, options: draft.options!.map((x, j) => ({ ...x, correct: j === i })), answer: o.text })}
              />
              <input
                className="field text-base"
                value={o.text}
                aria-label={`Choice ${i + 1}`}
                onChange={(e) => setDraft({ ...draft, options: draft.options!.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)), ...(o.correct ? { answer: e.target.value } : {}) })}
              />
            </div>
          ))}
        </fieldset>
      ) : (
        field('answer', 'Answer')
      )}
      {field('explanation', 'Why (shown after answering)', 2)}
      {error && (
        <p className="text-sm text-cat-fx" role="alert">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button className="btn btn-aura" onClick={save}>
          Save
        </button>
        <button className="btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}
