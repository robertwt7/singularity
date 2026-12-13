import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { findRecipe, findTimer, handsCoachGraph, RECIPES, splitSteps, type GestureCommand, type Recipe } from '@singularity/nodes'
import { engine } from '../engine/engine'
import { useStore } from '../store'
import { askClaude, listSessions, saveSession, type Session } from './api'
import { CoachTopBar, Segmented, formatTime } from './CoachLayout'
import { History } from './History'
import { useNodeValue, useSpeech, useVoiceCommand, useWakeLock } from './hooks'
import type { PDFDocumentProxy } from './pdf'

type Tool = 'cook' | 'slides'
type Phase = 'setup' | 'active' | 'done'
type Command = GestureCommand | 'repeat' | 'timer'

interface GestureStats {
  event: { command: GestureCommand; n: number } | null
  pointer: { x: number; y: number } | null
  pointing: boolean
  hold: number
}

interface Timer {
  id: number
  label: string
  endsAt: number
  total: number
  done: boolean
}

const RECIPE_KEY = 'singularity.hands.recipe'
const OWN_KEY = 'singularity.hands.own'
const VOICE_WORDS = ['next', 'back', 'repeat', 'timer']
const COMMAND_LABEL: Record<Command, string> = { next: 'Next', prev: 'Back', pinch: 'Pinch', palm: 'Again', confirm: 'Thumbs up', repeat: 'Again', timer: 'Timer' }
const isLight = () => matchMedia('(pointer: coarse)').matches
/** The same size the graph's camera asks for, so the preview shares its stream. */
const cameraSize = (light: boolean) => (light ? { width: 640, height: 480 } : { width: 1280, height: 720 })

/** Soft chime for a finished timer. */
function chime() {
  try {
    const ctx = engine.services.media.audioContext()
    ;[880, 660, 880].forEach((f, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      const at = ctx.currentTime + i * 0.22
      o.frequency.value = f
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(0.15, at + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.6)
      o.connect(g).connect(ctx.destination)
      o.start(at)
      o.stop(at + 0.65)
    })
  } catch {
    // No audio is fine.
  }
}

export function HandsCoach() {
  const [tool, setTool] = useState<Tool>('cook')
  const [phase, setPhase] = useState<Phase>('setup')
  const [recipeId, setRecipeIdState] = useState(() => localStorage.getItem(RECIPE_KEY) ?? RECIPES[0].id)
  const setRecipeId = (id: string) => {
    localStorage.setItem(RECIPE_KEY, id)
    setRecipeIdState(id)
  }
  const [ownText, setOwnTextState] = useState(() => localStorage.getItem(OWN_KEY) ?? '')
  const setOwnText = (t: string) => {
    localStorage.setItem(OWN_KEY, t)
    setOwnTextState(t)
  }
  const [pdf, setPdf] = useState<{ doc: PDFDocumentProxy; name: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [history, setHistory] = useState<Session[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [flash, setFlash] = useState<{ label: string; n: number } | null>(null)
  const started = useStore((s) => s.started)
  const light = useMemo(isLight, [])
  const startedAt = useRef(0)
  const commands = useRef(0)
  const handler = useRef<(c: Command) => void>(() => {})

  const recipe: Recipe = recipeId === 'own' ? { id: 'own', title: 'Your recipe', serves: 0, minutes: 0, steps: splitSteps(ownText) } : (findRecipe(recipeId) ?? RECIPES[0])

  useEffect(() => {
    void listSessions('hands').then(setHistory)
  }, [])

  const graph = useMemo(() => handsCoachGraph({ light }), [light])
  useEffect(() => {
    useStore.getState().set({ graph: structuredClone(graph), title: 'Hands-free', tagline: '', slug: null, selected: null })
  }, [graph])

  // Every command, from a hand or a voice, goes through one place.
  const fire = (c: Command) => {
    if (phase !== 'active') return
    commands.current++
    setFlash({ label: COMMAND_LABEL[c], n: commands.current })
    handler.current(c)
  }
  const stats = useNodeValue<GestureStats>('gestures', 'stats', 30)
  const seen = useRef(0)
  useEffect(() => {
    const e = stats?.event
    if (!e || e.n === seen.current) return
    seen.current = e.n
    fire(e.command)
  }, [stats?.event?.n])

  // Voice is the backup for messy hands. Interim and final results both match, so debounce.
  const lastVoice = useRef({ word: '', at: 0 })
  useVoiceCommand(
    VOICE_WORDS,
    (word) => {
      if (typeof speechSynthesis !== 'undefined' && speechSynthesis.speaking) return
      const now = performance.now()
      if (word === lastVoice.current.word && now - lastVoice.current.at < 1500) return
      lastVoice.current = { word, at: now }
      fire(word === 'back' ? 'prev' : word === 'next' ? 'next' : word === 'repeat' ? 'repeat' : 'timer')
    },
    phase === 'active' && tool === 'cook',
  )

  useEffect(() => {
    if (!flash) return
    const t = setTimeout(() => setFlash(null), 700)
    return () => clearTimeout(t)
  }, [flash])

  useWakeLock(phase === 'active')

  const start = async () => {
    setError(null)
    try {
      await engine.services.media.camera(cameraSize(light))
      engine.services.media.audioContext()
      useStore.getState().set({ started: true })
      engine.apply(useStore.getState().graph, true)
      startedAt.current = performance.now()
      commands.current = 0
      setPhase('active')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The camera could not be opened.')
    }
  }

  const finish = (done: boolean) => {
    speechSynthesis?.cancel()
    setPhase(done ? 'done' : 'setup')
    if (commands.current > 0) {
      void saveSession({
        kind: 'hands',
        detail: tool,
        value: commands.current,
        score: null,
        durationMs: Math.round(performance.now() - startedAt.current),
        data: tool === 'cook' ? { recipe: recipe.id, finished: done } : { pages: pdf?.doc.numPages ?? 0 },
      }).then(() => listSessions('hands').then(setHistory))
    }
  }

  return (
    <>
      <CoachTopBar>
        <button className="btn" onClick={() => setHistoryOpen(true)}>
          History
        </button>
      </CoachTopBar>
      <AnimatePresence mode="wait">
        {phase === 'setup' && (
          <Setup
            key="setup"
            tool={tool}
            setTool={setTool}
            recipeId={recipeId}
            setRecipeId={setRecipeId}
            ownText={ownText}
            setOwnText={setOwnText}
            ownSteps={recipeId === 'own' ? recipe.steps.length : 0}
            pdf={pdf}
            setPdf={setPdf}
            started={started}
            error={error}
            setError={setError}
            onStart={() => void start()}
          />
        )}
        {phase === 'active' && tool === 'cook' && <CookAlong key="cook" recipe={recipe} handler={handler} hold={stats?.hold ?? 0} onFinish={finish} />}
        {phase === 'active' && tool === 'slides' && pdf && (
          <Slides key="slides" light={light} doc={pdf.doc} handler={handler} pointer={stats?.pointing ? stats.pointer : null} hold={stats?.hold ?? 0} onExit={() => finish(false)} />
        )}
        {phase === 'done' && (
          <motion.section key="done" className="fixed inset-x-0 bottom-0 z-10 p-4 sm:p-10" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="glass max-w-[36rem] rounded-[var(--radius-panel)] p-6 sm:p-8">
              <p className="display text-[clamp(2.4rem,7vw,4rem)] leading-[0.95]">Enjoy.</p>
              <p className="mt-2 text-lg text-text/80">
                {recipe.title}, cooked with {commands.current} {commands.current === 1 ? 'gesture' : 'gestures'} and no sticky screen.
              </p>
              <div className="mt-6 flex gap-2">
                <button className="btn btn-aura h-11 px-6" onClick={() => setPhase('setup')}>
                  Pick another
                </button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {flash && phase === 'active' && (
          <motion.div
            key={flash.n}
            className="glass pointer-events-none fixed right-4 top-20 z-40 rounded-full px-4 py-2 text-lg font-bold sm:right-8"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            role="status"
          >
            {flash.label}
          </motion.div>
        )}
      </AnimatePresence>

      <History open={historyOpen} onClose={() => setHistoryOpen(false)} sessions={history} groups={{ cook: 'Cooking', slides: 'Presenting' }} unit={() => 'gestures'} />
    </>
  )
}

function Setup(props: {
  tool: Tool
  setTool: (t: Tool) => void
  recipeId: string
  setRecipeId: (id: string) => void
  ownText: string
  setOwnText: (t: string) => void
  ownSteps: number
  pdf: { doc: PDFDocumentProxy; name: string } | null
  setPdf: (p: { doc: PDFDocumentProxy; name: string } | null) => void
  started: boolean
  error: string | null
  setError: (e: string | null) => void
  onStart: () => void
}) {
  const caps = useStore((s) => s.caps)
  const toast = useStore((s) => s.toast)
  const [tidying, setTidying] = useState(false)
  const [loading, setLoading] = useState(false)

  const tidy = async () => {
    setTidying(true)
    const text = await askClaude(
      props.ownText,
      'Rewrite this recipe as a numbered list of short, clear cooking steps, one action per step, keeping every quantity, temperature and time. Output only the numbered steps.',
      () => {},
    )
    setTidying(false)
    if (text === null) toast('Tidying needs an Anthropic key. Add one under Keys.', 'warn')
    else props.setOwnText(text.trim())
  }

  const openFile = async (file: File | undefined) => {
    if (!file) return
    setLoading(true)
    props.setError(null)
    try {
      const { openPdf } = await import('./pdf')
      props.setPdf({ doc: await openPdf(file), name: file.name })
    } catch {
      props.setError('That file couldn’t be opened as a PDF.')
    } finally {
      setLoading(false)
    }
  }

  const ready = props.tool === 'cook' ? props.recipeId !== 'own' || props.ownSteps >= 2 : !!props.pdf
  return (
    <motion.section
      className="fixed inset-x-0 bottom-0 z-10 max-h-[100dvh] overflow-y-auto p-4 pt-20 sm:p-10"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20, filter: 'blur(8px)' }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="max-w-[48rem]">
        <h1 className="display text-[clamp(2.8rem,9vw,6.5rem)]">Hands-free</h1>
        <p className="mt-3 max-w-[36rem] text-lg text-text/80 [font-variation-settings:'wdth'_90]">
          Swipe the air to turn the page, pinch to start a timer, point to use a laser pointer. For flour on your fingers, or a room full of people.
        </p>
        <div className="mt-6">
          <Segmented
            label="Use it for"
            value={props.tool}
            options={[
              { value: 'cook', label: 'Cooking' },
              { value: 'slides', label: 'Presenting slides' },
            ]}
            onChange={props.setTool}
          />
        </div>

        {props.tool === 'cook' ? (
          <div className="mt-5">
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {RECIPES.map((r) => (
                <li key={r.id}>
                  <button className="w-full rounded-xl px-3 py-2 text-left transition hover:bg-white/6 aria-pressed:bg-white/12" aria-pressed={props.recipeId === r.id} onClick={() => props.setRecipeId(r.id)}>
                    <span className="block font-semibold leading-snug">{r.title}</span>
                    <span className="block text-sm text-muted">
                      {r.steps.length} steps, about {r.minutes} min, serves {r.serves}
                    </span>
                  </button>
                </li>
              ))}
              <li>
                <button className="w-full rounded-xl px-3 py-2 text-left transition hover:bg-white/6 aria-pressed:bg-white/12" aria-pressed={props.recipeId === 'own'} onClick={() => props.setRecipeId('own')}>
                  <span className="block font-semibold leading-snug">Your own recipe</span>
                  <span className="block text-sm text-muted">Paste it in</span>
                </button>
              </li>
            </ul>
            {props.recipeId === 'own' && (
              <div className="mt-3">
                <textarea
                  className="field min-h-[9rem] text-base leading-relaxed"
                  value={props.ownText}
                  onChange={(e) => props.setOwnText(e.target.value)}
                  aria-label="Your recipe"
                  placeholder="Paste a recipe. Numbered steps work best."
                  autoFocus
                />
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
                  <span>{props.ownSteps} steps found.</span>
                  {caps?.llm && props.ownText.trim() && (
                    <button className="btn h-9 border border-line" disabled={tidying} onClick={() => void tidy()}>
                      {tidying ? 'Tidying…' : 'Tidy into steps with Claude'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-5">
            <label className="btn inline-flex h-11 cursor-pointer border border-line px-5">
              {loading ? 'Opening…' : props.pdf ? 'Open a different PDF' : 'Open a PDF'}
              <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => void openFile(e.target.files?.[0])} />
            </label>
            {props.pdf && (
              <p className="mt-3 text-text/80">
                {props.pdf.name}, {props.pdf.doc.numPages} {props.pdf.doc.numPages === 1 ? 'page' : 'pages'}.
              </p>
            )}
            <p className="mt-2 text-sm text-muted">Export your deck as a PDF from Keynote, PowerPoint or Google Slides. It stays in this browser.</p>
          </div>
        )}

        <div className="mt-6">
          <button className="btn btn-aura h-13 px-7 text-base" onClick={props.onStart} disabled={!ready}>
            {props.started ? 'Start' : props.tool === 'cook' ? 'Turn on camera and start cooking' : 'Turn on camera and present'}
          </button>
        </div>
        {props.error && (
          <p className="mt-4 text-sm text-cat-fx" role="alert">
            {props.error}
          </p>
        )}
        <p className="mt-5 max-w-[40rem] text-sm text-muted">Your hands are tracked on this device and nothing is recorded. Prop the device up so it can see one hand at chest height.</p>
      </div>
    </motion.section>
  )
}

/** A ring that fills while an open palm is held. */
function HoldRing({ value }: { value: number }) {
  if (value <= 0.05) return null
  const r = 18
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 44 44" className="size-11 -rotate-90" aria-hidden>
      <circle cx="22" cy="22" r={r} fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="4" />
      <circle cx="22" cy="22" r={r} fill="none" stroke="var(--aura)" strokeWidth="4" strokeDasharray={c} strokeDashoffset={c * (1 - value)} strokeLinecap="round" />
    </svg>
  )
}

function CookAlong({ recipe, handler, hold, onFinish }: { recipe: Recipe; handler: React.MutableRefObject<(c: Command) => void>; hold: number; onFinish: (done: boolean) => void }) {
  const [index, setIndex] = useState(0)
  const [timers, setTimers] = useState<Timer[]>([])
  const [now, setNow] = useState(Date.now())
  const speech = useSpeech()
  const step = recipe.steps[index] ?? ''
  const timer = findTimer(step)
  const running = timers.some((t) => !t.done && t.label === `Step ${index + 1}`)

  useEffect(() => speech.say(`Step ${index + 1}. ${step}`), [index])

  const startTimer = () => {
    if (!timer || running) return
    setTimers((list) => [...list, { id: Date.now(), label: `Step ${index + 1}`, endsAt: Date.now() + timer.seconds * 1000, total: timer.seconds * 1000, done: false }])
    speech.say(`Timer started, ${timer.label}.`)
  }

  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now()
      setNow(t)
      setTimers((list) => {
        let changed = false
        const next = list.map((x) => {
          if (x.done || x.endsAt > t) return x
          changed = true
          chime()
          speech.say(`${x.label} timer is done.`)
          return { ...x, done: true }
        })
        return changed ? next : list
      })
    }, 250)
    return () => clearInterval(id)
  }, [])

  handler.current = (c) => {
    if (c === 'next') index < recipe.steps.length - 1 ? setIndex(index + 1) : onFinish(true)
    else if (c === 'prev') setIndex(Math.max(0, index - 1))
    else if (c === 'palm' || c === 'repeat') speech.say(`Step ${index + 1}. ${step}`)
    else if (c === 'pinch' || c === 'timer') {
      // A pinch dismisses a finished timer first, otherwise starts this step's timer.
      const rang = timers.find((t) => t.done)
      if (rang) setTimers((list) => list.filter((t) => t.id !== rang.id))
      else startTimer()
    }
  }

  return (
    <motion.section className="fixed inset-0 z-10 flex flex-col bg-ink/60 p-4 pt-20 sm:p-10 sm:pt-24" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="flex items-start justify-between gap-4">
        <p className="text-lg text-text/80">
          {recipe.title}: step {index + 1} of {recipe.steps.length}
        </p>
        <div className="flex flex-col items-end gap-1.5">
          {timers.map((t) => (
            <button
              key={t.id}
              className={`glass rounded-full px-4 py-1.5 text-lg font-bold tabular-nums ${t.done ? 'animate-pulse text-cat-fx' : ''}`}
              onClick={() => setTimers((list) => list.filter((x) => x.id !== t.id))}
              aria-label={`${t.label} timer, ${t.done ? 'done, tap to dismiss' : 'tap to cancel'}`}
            >
              {t.done ? `${t.label} done` : `${t.label} ${formatTime(t.endsAt - now)}`}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-1 flex-col justify-center">
        <AnimatePresence mode="wait">
          <motion.p
            key={index}
            className="display max-w-[22ch] text-[clamp(2rem,min(7.5vw,9vh),5.6rem)] leading-[1.02]"
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          >
            {step}
          </motion.p>
        </AnimatePresence>
        {timer && !running && <p className="mt-5 text-lg text-aura">Pinch to start a {formatTime(timer.seconds * 1000)} timer</p>}
        {recipe.steps[index + 1] && <p className="mt-6 max-w-[60ch] text-base text-text/55">Then: {recipe.steps[index + 1]}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <HoldRing value={hold} />
        <button className="btn h-11 border border-line" onClick={() => handler.current('prev')} disabled={index === 0}>
          Back
        </button>
        <button className="btn btn-aura h-11 px-6" onClick={() => handler.current('next')}>
          {index < recipe.steps.length - 1 ? 'Next' : 'Finish'}
        </button>
        <button className="btn h-11" onClick={() => onFinish(false)}>
          Stop
        </button>
        <p className="w-full text-sm text-muted sm:ml-3 sm:w-auto">Swipe left for next, right to go back. Hold up an open palm to hear it again. Or say “next”, “back”, “repeat”, “timer”.</p>
      </div>
    </motion.section>
  )
}

function Slides({ light, doc, handler, pointer, hold, onExit }: { light: boolean; doc: PDFDocumentProxy; handler: React.MutableRefObject<(c: Command) => void>; pointer: { x: number; y: number } | null; hold: number; onExit: () => void }) {
  const [page, setPage] = useState(1)
  const canvas = useRef<HTMLCanvasElement>(null)
  const preview = useRef<HTMLVideoElement>(null)
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight })
  const go = (n: number) => setPage(Math.min(doc.numPages, Math.max(1, n)))

  useEffect(() => {
    const onResize = () => setSize({ w: innerWidth, h: innerHeight })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') handler.current('next')
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') handler.current('prev')
    }
    addEventListener('resize', onResize)
    addEventListener('keydown', onKey)
    void engine.services.media.camera(cameraSize(light)).then((stream) => {
      if (preview.current) {
        preview.current.srcObject = stream
        void preview.current.play().catch(() => {})
      }
    })
    return () => {
      removeEventListener('resize', onResize)
      removeEventListener('keydown', onKey)
    }
  }, [])

  useEffect(() => {
    if (canvas.current) void import('./pdf').then(({ renderPage }) => renderPage(doc, page, canvas.current!, size.w, size.h))
  }, [page, size.w, size.h])

  handler.current = (c) => {
    if (c === 'next' || c === 'pinch') go(page + 1)
    else if (c === 'prev') go(page - 1)
  }

  // Your hand only reaches the middle of the camera's view, so that range maps to the whole slide.
  const reach = (v: number, lo: number, hi: number) => Math.min(1, Math.max(0, (v - lo) / (hi - lo)))
  return (
    <motion.section className="fixed inset-0 z-30 grid place-items-center bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <canvas ref={canvas} aria-label={`Slide ${page} of ${doc.numPages}`} />
      {pointer && (
        <div
          className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ff3b3b] shadow-[0_0_14px_4px_rgba(255,59,59,0.75)]"
          style={{ left: `${reach(pointer.x, 0.2, 0.8) * 100}%`, top: `${reach(pointer.y, 0.15, 0.75) * 100}%` }}
        />
      )}
      <video ref={preview} muted playsInline className="absolute bottom-4 left-4 w-40 rounded-xl opacity-80 [transform:scaleX(-1)] sm:w-52" />
      <div className="absolute bottom-4 right-4 flex items-center gap-2">
        <HoldRing value={hold} />
        <span className="glass rounded-full px-3 py-1.5 text-sm font-semibold tabular-nums">
          {page} / {doc.numPages}
        </span>
        <button className="btn h-9 text-sm" onClick={() => void document.documentElement.requestFullscreen?.()}>
          Full screen
        </button>
        <button className="btn h-9 text-sm" onClick={onExit}>
          Exit
        </button>
      </div>
    </motion.section>
  )
}
