import { AnimatePresence } from 'motion/react'
import { useCallback, useEffect, useState } from 'react'
import { studyCoachGraph } from '@singularity/nodes'
import { dueCards, type SrsCard } from '@singularity/nodes/study'
import { engine } from '../engine/engine'
import { navigate } from '../lib/router'
import { useStore } from '../store'
import { listSessions, type Session } from './api'
import { CoachTopBar } from './CoachLayout'
import { History } from './History'
import { useSpeech } from './hooks'
import { getPack, inAccount, listCards, listPacks, type LocalPack } from './study/store'
import { Home } from './study/Home'
import { Make } from './study/Make'
import { Practice, PracticeDone, type QueueEntry } from './study/Practice'
import { Quiz } from './study/Quiz'
import { Review } from './study/Review'

type View =
  | { name: 'home' }
  | { name: 'make' }
  | { name: 'review'; packId: string; dropped: number }
  | { name: 'practice'; packId: string | null; queue: QueueEntry[]; title: string }
  | { name: 'done'; packId: string | null; summary: { right: number; total: number; nextDue: number | null } }

/** Most cards in one sitting: short, frequent sessions beat one long one. */
const SESSION_SIZE = 20

/**
 * Study Packs: make retrieval practice from your own material, review it on an FSRS schedule, and
 * share it as a class quiz. A guest's packs stay in this browser (IndexedDB); signed in, they live
 * in the account (`./study/store` picks).
 */
export function StudyCoach({ packSlug }: { packSlug?: string }) {
  const toast = useStore((s) => s.toast)
  const userId = useStore((s) => s.user?.id)
  const syncedAt = useStore((s) => s.syncedAt)
  const speech = useSpeech()
  const [view, setView] = useState<View>({ name: 'home' })
  const [packs, setPacks] = useState<LocalPack[]>([])
  const [cards, setCards] = useState<SrsCard[]>([])
  const [history, setHistory] = useState<Session[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)

  useEffect(() => {
    // A quiet scene with no camera or microphone: nothing about the learner is captured here.
    const graph = studyCoachGraph()
    useStore.getState().set({ graph: structuredClone(graph), title: 'Study Packs', tagline: 'Notes in. A quiz out.', slug: null, selected: null })
    engine.apply(graph, true)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([listPacks(), listCards()])
      setPacks(p)
      setCards(c)
    } catch (err) {
      if (inAccount()) toast(err instanceof Error ? err.message : 'Couldn’t reach your account. Check your connection.', 'warn')
      else toast('This browser is blocking storage, so packs can’t be saved here (private mode?).', 'warn')
    }
  }, [toast])

  // Signing in or out switches where packs live; a finished sign-in sync brings this device's packs in.
  // Never mid-card: a Practice run keeps the queue it started with.
  useEffect(() => {
    void refresh()
    void listSessions('study').then(setHistory)
  }, [refresh, userId, syncedAt])

  /** The list leaves out source pages in an account; citations need them, so load packs whole when opened. */
  const withPages = async (p: LocalPack) => (p.pages === null && (p as { hasPages?: boolean }).hasPages ? ((await getPack(p.id)) ?? p) : p)

  const practise = async (packId: string | null) => {
    let p: LocalPack[]
    let c: Awaited<ReturnType<typeof listCards>>
    try {
      ;[p, c] = await Promise.all([listPacks(), listCards()])
    } catch (err) {
      return toast(err instanceof Error ? err.message : 'Couldn’t load your packs.', 'warn')
    }
    const byId = new Map(p.map((x) => [x.id, x]))
    const pool = packId ? c.filter((x) => x.packId === packId) : c
    let chosen = dueCards(pool, Date.now())
    // Nothing due in this pack: practise it anyway, soonest-due first (FSRS handles early reviews).
    if (!chosen.length && packId) chosen = [...pool].sort((a, b) => a.due - b.due)
    const queue = chosen
      .map((card) => {
        const local = byId.get(card.packId)
        const item = local?.pack.items.find((i) => i.id === card.itemId)
        return local && item ? { local, item, card } : null
      })
      .filter((e): e is QueueEntry => !!e)
      .slice(0, SESSION_SIZE)
    if (!queue.length) return toast('Nothing to practise yet. Make or add a pack first.')
    try {
      const whole = new Map(await Promise.all([...new Set(queue.map((e) => e.local.id))].map(async (id) => [id, await withPages(byId.get(id)!)] as const)))
      for (const e of queue) e.local = whole.get(e.local.id) ?? e.local
    } catch {
      /* citations fall back to the quote alone */
    }
    setView({ name: 'practice', packId, queue, title: packId ? byId.get(packId)!.pack.title : 'Mixed review' })
  }

  const openPack = async (id: string) => {
    const listed = packs.find((p) => p.id === id)
    if (!listed) return
    try {
      const whole = await withPages(listed)
      setPacks((all) => all.map((x) => (x.id === id ? whole : x)))
    } catch (err) {
      return toast(err instanceof Error ? err.message : 'Couldn’t open that pack.', 'warn')
    }
    setView({ name: 'review', packId: id, dropped: 0 })
  }

  const goHome = () => {
    void refresh()
    void listSessions('study').then(setHistory)
    setView({ name: 'home' })
  }

  const reviewPack = view.name === 'review' ? packs.find((p) => p.id === view.packId) : undefined

  return (
    <>
      <CoachTopBar>
        <button className="btn" onClick={speech.toggle} aria-pressed={speech.on}>
          {speech.on ? 'Voice on' : 'Voice off'}
        </button>
        <button className="btn" onClick={() => setHistoryOpen(true)}>
          History
        </button>
      </CoachTopBar>

      <AnimatePresence mode="wait">
        {packSlug ? (
          <Quiz key={`quiz-${packSlug}`} slug={packSlug} onHome={() => navigate({ kind: 'coach', coach: 'study' })} />
        ) : view.name === 'home' ? (
          <Home key="home" packs={packs} cards={cards} onMake={() => setView({ name: 'make' })} onPractice={(id) => void practise(id)} onOpen={(id) => void openPack(id)} onChanged={() => void refresh()} />
        ) : view.name === 'make' ? (
          <Make
            key="make"
            onBack={goHome}
            onMade={async (packId, dropped) => {
              await refresh()
              setView({ name: 'review', packId, dropped })
            }}
          />
        ) : view.name === 'review' && reviewPack ? (
          <Review
            key={`review-${reviewPack.id}`}
            local={reviewPack}
            dropped={view.dropped}
            onBack={goHome}
            onPractice={() => void practise(reviewPack.id)}
            onChange={(p) => setPacks((all) => all.map((x) => (x.id === p.id ? p : x)))}
          />
        ) : view.name === 'practice' ? (
          <Practice key={`practice-${view.packId}`} queue={view.queue} title={view.title} onDone={(summary) => setView({ name: 'done', packId: view.packId, summary })} />
        ) : view.name === 'done' ? (
          <PracticeDone key="done" summary={view.summary} onHome={goHome} onAgain={view.packId ? () => void practise(view.packId) : undefined} />
        ) : null}
      </AnimatePresence>

      <History
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        sessions={history}
        groups={Object.fromEntries([...new Set(history.map((s) => s.detail))].map((d) => [d, d]))}
        unit={() => 'right first try'}
      />
    </>
  )
}
