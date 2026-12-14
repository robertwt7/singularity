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
import { listCards, listPacks, type LocalPack } from './study/store'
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
 * share it as a class quiz. Everything personal stays in this browser (IndexedDB).
 */
export function StudyCoach({ packSlug }: { packSlug?: string }) {
  const toast = useStore((s) => s.toast)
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
    } catch {
      toast('This browser is blocking storage, so packs can’t be saved here (private mode?).', 'warn')
    }
  }, [toast])

  useEffect(() => {
    void refresh()
    void listSessions('study').then(setHistory)
  }, [refresh])

  const practise = async (packId: string | null) => {
    const [p, c] = await Promise.all([listPacks(), listCards()])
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
    setView({ name: 'practice', packId, queue, title: packId ? byId.get(packId)!.pack.title : 'Mixed review' })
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
          <Home key="home" packs={packs} cards={cards} onMake={() => setView({ name: 'make' })} onPractice={(id) => void practise(id)} onOpen={(id) => setView({ name: 'review', packId: id, dropped: 0 })} onChanged={() => void refresh()} />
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
