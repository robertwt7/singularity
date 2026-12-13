import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { countFillers, scriptWords, speakCoachGraph, type DeliverySnapshot } from '@singularity/nodes'
import { engine } from '../engine/engine'
import { useStore } from '../store'
import { askClaude, listSessions, saveSession, type Session } from './api'
import { CoachTopBar, Segmented, formatTime } from './CoachLayout'
import { History } from './History'
import { speechRecognition, useNodeValue, useWakeLock } from './hooks'
import { speakInMyVoice } from './voice'

type Phase = 'setup' | 'active' | 'summary'
type Mode = 'script' | 'question'
type Stats = DeliverySnapshot & { cursor: number }

const SCRIPT_KEY = 'singularity.speak.script'
const MODE_KEY = 'singularity.speak.mode'
const PACE = { low: 120, high: 165 }
const AUTO_WPM = 145

const QUESTIONS = [
  'Tell me about yourself in under a minute.',
  'Describe a project you are proud of and what you did on it.',
  'Tell me about a time you disagreed with someone at work. What happened?',
  'What is something you changed your mind about recently?',
  'Pitch your product or idea to someone who has never heard of it.',
  'Explain what you do to a smart twelve-year-old.',
  'Tell me about a mistake you made and what you learned from it.',
  'Why do you want this job?',
  'Give a toast at your best friend’s wedding.',
  'Convince me to read your favourite book.',
]

const SAMPLE = `Good morning everyone. Today I want to make the case for moving our team to a four day week. For the last three months we ran a quiet experiment with six volunteers. They shipped the same amount of work, they took fewer sick days, and every one of them asked to keep going. So here is my proposal: starting next quarter, we try it with the whole team for eight weeks, we measure the same numbers, and we decide together whether to keep it.`

const isLight = () => matchMedia('(pointer: coarse)').matches

function paceVerdict(wpm: number) {
  if (!wpm) return { label: 'Waiting for you to speak', tone: 'text-muted' }
  if (wpm < PACE.low) return { label: 'A little slow', tone: 'text-cat-ai' }
  if (wpm > PACE.high) return { label: 'A little fast', tone: 'text-cat-fx' }
  return { label: 'Right in the zone', tone: 'text-cat-transform' }
}

/** One 0-100 number for the history line: pace in the band, few fillers, eyes on the lens. */
function deliveryScore(s: Stats) {
  const minutes = Math.max(s.speakingMs / 60_000, 0.25)
  const paceOff = s.wpm < PACE.low ? PACE.low - s.wpm : s.wpm > PACE.high ? s.wpm - PACE.high : 0
  const fillersPerMin = s.fillers / minutes
  const eye = s.eyeContact ?? 70
  return Math.round(Math.max(0, Math.min(100, 100 - paceOff * 0.6 - fillersPerMin * 6 - Math.max(0, 70 - eye) * 0.5)))
}

export function SpeakCoach() {
  const [mode, setModeState] = useState<Mode>(() => (localStorage.getItem(MODE_KEY) as Mode) ?? 'script')
  const setMode = (m: Mode) => {
    localStorage.setItem(MODE_KEY, m)
    setModeState(m)
  }
  const [script, setScriptState] = useState(() => localStorage.getItem(SCRIPT_KEY) ?? SAMPLE)
  const setScript = (s: string) => {
    localStorage.setItem(SCRIPT_KEY, s)
    setScriptState(s)
  }
  const [question, setQuestion] = useState(() => QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)])
  const [phase, setPhase] = useState<Phase>('setup')
  const [result, setResult] = useState<(Stats & { durationMs: number }) | null>(null)
  const [history, setHistory] = useState<Session[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const started = useStore((s) => s.started)
  const startAt = useRef(0)
  const light = useMemo(isLight, [])
  const canListen = useMemo(() => !!speechRecognition(), [])

  useEffect(() => {
    void listSessions('speech').then(setHistory)
  }, [])

  const graph = useMemo(
    () => speakCoachGraph({ script: mode === 'script' ? script : '', language: navigator.language || 'en-US', light }),
    [mode, script, light],
  )
  // Script edits only reach the running graph when a session starts, so typing doesn't reset anything.
  const applyGraph = () => useStore.getState().set({ graph: structuredClone(graph), title: 'Speaking Coach', tagline: '', slug: null, selected: null })
  useEffect(() => {
    if (!useStore.getState().started) applyGraph()
  }, [graph])

  const start = async () => {
    setError(null)
    try {
      await Promise.all([engine.services.media.camera({ width: light ? 640 : 1280, height: light ? 480 : 720 }), engine.services.media.mic()])
      engine.services.media.audioContext()
      applyGraph()
      useStore.getState().set({ started: true })
      engine.apply(useStore.getState().graph, true)
      setTimeout(() => void engine.action('delivery', 'reset'), 300)
      startAt.current = performance.now()
      setPhase('active')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The camera or microphone could not be opened.')
    }
  }

  const finish = () => {
    const s = engine.value<Stats>('delivery', 'stats')
    if (!s) return setPhase('setup')
    const durationMs = performance.now() - startAt.current
    setResult({ ...s, durationMs })
    setPhase('summary')
    if (s.words > 5) {
      void saveSession({
        kind: 'speech',
        detail: mode,
        value: s.wpm,
        score: deliveryScore(s),
        durationMs: Math.round(durationMs),
        data: { words: s.words, fillers: s.fillers, fillerCounts: s.fillerCounts, pauses: s.pauses, eyeContact: s.eyeContact },
      }).then(() => listSessions('speech').then(setHistory))
    }
  }

  useWakeLock(phase === 'active')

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
            mode={mode}
            setMode={setMode}
            script={script}
            setScript={setScript}
            question={question}
            nextQuestion={() => setQuestion(QUESTIONS[(QUESTIONS.indexOf(question) + 1) % QUESTIONS.length])}
            canListen={canListen}
            started={started}
            error={error}
            onStart={() => void start()}
          />
        )}
        {phase === 'active' && (
          <Active key="active" mode={mode} script={script} question={question} canListen={canListen} startAt={startAt.current} onFinish={finish} />
        )}
        {phase === 'summary' && result && (
          <Summary key="summary" result={result} mode={mode} question={question} onAgain={() => void start()} onEdit={() => setPhase('setup')} />
        )}
      </AnimatePresence>
      <History
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        sessions={history}
        groups={{ script: 'Script practice', question: 'Answering questions' }}
        unit={() => 'wpm'}
      />
    </>
  )
}

function Setup(props: {
  mode: Mode
  setMode: (m: Mode) => void
  script: string
  setScript: (s: string) => void
  question: string
  nextQuestion: () => void
  canListen: boolean
  started: boolean
  error: string | null
  onStart: () => void
}) {
  const caps = useStore((s) => s.caps)
  const [topic, setTopic] = useState('')
  const [drafting, setDrafting] = useState(false)
  const toast = useStore((s) => s.toast)

  const draft = async () => {
    if (!topic.trim()) return
    setDrafting(true)
    const text = await askClaude(
      `Write a script I will read aloud, about: ${topic.trim()}`,
      'You write short spoken scripts for someone practising public speaking. 120 to 180 words. Plain sentences only: no headings, no markdown, no stage directions, no lists. Natural, confident, conversational.',
      (t) => props.setScript(t),
    )
    setDrafting(false)
    if (text === null) toast('Drafting needs an Anthropic key. Add one under Keys.', 'warn')
  }

  const wordCount = scriptWords(props.script).length

  return (
    <motion.section
      className="fixed inset-x-0 bottom-0 z-10 max-h-[100dvh] overflow-y-auto p-4 pt-20 sm:p-10"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20, filter: 'blur(8px)' }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="max-w-[48rem]">
        <h1 className="display text-[clamp(2.8rem,9vw,6.5rem)]">Speaking Coach</h1>
        <p className="mt-3 max-w-[38rem] text-lg text-text/80 [font-variation-settings:'wdth'_90]">
          A teleprompter that follows your voice, with live feedback on pace, filler words and eye contact.
        </p>
        <div className="mt-6">
          <Segmented
            label="Practise"
            value={props.mode}
            options={[
              { value: 'script', label: 'Reading a script' },
              { value: 'question', label: 'Answering a question' },
            ]}
            onChange={props.setMode}
          />
        </div>

        {props.mode === 'script' ? (
          <div className="mt-4">
            <textarea
              className="field min-h-[11rem] text-base leading-relaxed"
              value={props.script}
              onChange={(e) => props.setScript(e.target.value)}
              aria-label="Your script"
              placeholder="Paste what you want to say."
            />
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
              <span>
                {wordCount} words, about {formatTime((wordCount / AUTO_WPM) * 60_000)} at a steady pace.
              </span>
              {caps?.llm && (
                <span className="flex flex-1 items-center gap-2">
                  <input className="field h-9 min-w-[12rem] flex-1" placeholder="Or describe a topic and Claude drafts it" value={topic} onChange={(e) => setTopic(e.target.value)} />
                  <button className="btn h-9 border border-line" disabled={!topic.trim() || drafting} onClick={draft}>
                    {drafting ? 'Drafting…' : 'Draft it'}
                  </button>
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-5">
            <p className="display text-[clamp(1.8rem,4vw,2.8rem)] leading-tight">{props.question}</p>
            <button className="btn -ml-3 mt-2 text-muted" onClick={props.nextQuestion}>
              Another question
            </button>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button className="btn btn-aura h-13 px-7 text-base" onClick={props.onStart} disabled={props.mode === 'script' && wordCount < 5}>
            {props.started ? 'Start' : 'Turn on camera and mic and start'}
          </button>
        </div>
        {props.error && (
          <p className="mt-4 text-sm text-cat-fx" role="alert">
            {props.error}
          </p>
        )}
        <p className="mt-5 max-w-[40rem] text-sm text-muted">
          {props.canListen
            ? 'Eye contact is measured on this device. Speech is transcribed by your browser’s built-in recogniser, which in Chrome runs on Google’s servers.'
            : 'This browser can’t transcribe speech, so the script scrolls at a steady pace and pace and filler words aren’t measured. Chrome or Edge can do both.'}
        </p>
      </div>
    </motion.section>
  )
}

function Meter({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: string }) {
  return (
    <div className="min-w-[5.5rem]">
      <p className="text-xs text-text/60">{label}</p>
      <p className={`text-2xl font-bold tabular-nums leading-tight ${tone ?? ''}`}>{value}</p>
      {note && <p className={`text-xs ${tone ?? 'text-muted'}`}>{note}</p>}
    </div>
  )
}

function Active({ mode, script, question, canListen, startAt, onFinish }: { mode: Mode; script: string; question: string; canListen: boolean; startAt: number; onFinish: () => void }) {
  const stats = useNodeValue<Stats>('delivery', 'stats', 12)
  const [paused, setPaused] = useState(false)
  const [autoCursor, setAutoCursor] = useState(-1)
  const [now, setNow] = useState(performance.now())

  useEffect(() => {
    const t = setInterval(() => setNow(performance.now()), 250)
    return () => clearInterval(t)
  }, [])

  // Without speech recognition the prompter scrolls at a steady pace instead.
  useEffect(() => {
    if (canListen || mode !== 'script' || paused) return
    const t = setInterval(() => setAutoCursor((c) => c + 1), 60_000 / AUTO_WPM)
    return () => clearInterval(t)
  }, [canListen, mode, paused])

  const cursor = canListen ? (stats?.cursor ?? -1) : autoCursor
  const pace = paceVerdict(stats?.wpm ?? 0)

  return (
    <motion.section className="fixed inset-0 z-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgb(8_6_28/0.82)_0%,rgb(8_6_28/0.55)_55%,rgb(8_6_28/0.85)_100%)]" />
      {mode === 'script' ? (
        <Prompter script={script} cursor={cursor} />
      ) : (
        <div className="absolute inset-x-0 top-20 mx-auto max-w-[56rem] px-5 sm:top-24">
          <p className="display text-[clamp(2rem,4.6vw,3.6rem)] leading-tight">{question}</p>
          <p className="mt-8 text-[clamp(1.1rem,2vw,1.5rem)] leading-relaxed text-text/70">
            {stats?.transcript ? <Highlighted text={stats.transcript.split(/\s+/).slice(-40).join(' ')} /> : 'Start talking whenever you are ready.'}
          </p>
        </div>
      )}

      <div className="glass absolute inset-x-3 bottom-3 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[var(--radius-panel)] p-4 sm:inset-x-auto sm:bottom-6 sm:left-1/2 sm:-translate-x-1/2 sm:px-6">
        <Meter label="Pace" value={canListen ? `${stats?.wpm ?? 0}` : '–'} note={canListen ? `wpm, ${pace.label.toLowerCase()}` : 'not measured'} tone={canListen ? pace.tone : undefined} />
        <Meter label="Fillers" value={canListen ? String(stats?.fillers ?? 0) : '–'} note={topFiller(stats)} />
        <Meter label="Long pauses" value={String(stats?.pauses ?? 0)} />
        <Meter label="Eye contact" value={stats?.eyeContact == null ? '–' : `${stats.eyeContact}%`} tone={stats?.eyeContact != null && stats.eyeContact < 50 ? 'text-cat-ai' : undefined} />
        <Meter label="Time" value={formatTime(now - startAt)} />
        <div className="flex gap-2">
          {!canListen && mode === 'script' && (
            <button className="btn h-11 border border-line" onClick={() => setPaused(!paused)}>
              {paused ? 'Resume' : 'Pause'}
            </button>
          )}
          <button className="btn btn-aura h-11 px-6" onClick={onFinish}>
            Finish
          </button>
        </div>
      </div>
    </motion.section>
  )
}

function topFiller(s: Stats | undefined) {
  const top = Object.entries(s?.fillerCounts ?? {}).sort((a, b) => b[1] - a[1])[0]
  return top ? `mostly “${top[0]}”` : undefined
}

/** The script, with spoken words dimmed and the next words lit, kept at eye level near the camera. */
function Prompter({ script, cursor }: { script: string; cursor: number }) {
  // Split into display tokens but index them by the same words the aligner sees.
  const tokens = useMemo(() => {
    let index = -1
    return script.split(/(\s+)/).map((raw) => {
      const hasWord = scriptWords(raw).length > 0
      if (hasWord) index += scriptWords(raw).length
      return { raw, index: hasWord ? index : -1 }
    })
  }, [script])
  const box = useRef<HTMLDivElement>(null)
  const current = useRef<HTMLSpanElement>(null)
  const [offset, setOffset] = useState(0)

  useLayoutEffect(() => {
    const el = current.current
    if (!el || !box.current) return setOffset(0)
    setOffset(Math.max(0, el.offsetTop - box.current.clientHeight * 0.18))
  }, [cursor])

  return (
    <div ref={box} className="absolute inset-x-0 top-16 bottom-36 overflow-hidden px-5 sm:top-20">
      <p
        className="mx-auto max-w-[52rem] text-[clamp(1.7rem,3.6vw,3rem)] font-semibold leading-[1.4] tracking-tight transition-transform duration-500 ease-out [font-variation-settings:'wdth'_88]"
        style={{ transform: `translateY(${-offset}px)` }}
      >
        {tokens.map((t, i) => {
          if (t.index < 0) return <span key={i}>{t.raw}</span>
          const spoken = t.index <= cursor
          const next = !spoken && t.index <= cursor + 4
          return (
            <span
              key={i}
              ref={t.index === Math.max(cursor, 0) ? current : undefined}
              className={`transition-colors duration-300 ${spoken ? 'text-text/30' : next ? 'text-aura' : 'text-text'}`}
            >
              {t.raw}
            </span>
          )
        })}
      </p>
    </div>
  )
}

/** Transcript text with filler words marked. */
function Highlighted({ text }: { text: string }) {
  const parts = text.split(/(\b(?:um+|uh+|erm|like|you know|basically|actually|literally|i mean|sort of|kind of)\b)/i)
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 && countFillers(p).total > 0 ? (
          <mark key={i} className="rounded bg-cat-fx/25 px-0.5 text-cat-fx">
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  )
}

function Summary({ result, mode, question, onAgain, onEdit }: { result: Stats & { durationMs: number }; mode: Mode; question: string; onAgain: () => void; onEdit: () => void }) {
  const caps = useStore((s) => s.caps)
  const toast = useStore((s) => s.toast)
  const [feedback, setFeedback] = useState('')
  const [asking, setAsking] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const pace = paceVerdict(result.wpm)
  const tighter = /Tighter version:\s*([\s\S]+)$/i.exec(feedback)?.[1]?.trim()
  const notes = feedback.split(/Tighter version:/i)[0].trim()

  const getFeedback = async () => {
    setAsking(true)
    const context = mode === 'question' ? `They were answering: "${question}".` : 'They were reading a prepared script.'
    const text = await askClaude(
      `${context}\nPace: ${result.wpm} words a minute. Filler words: ${result.fillers}. Long pauses: ${result.pauses}. Eye contact: ${result.eyeContact ?? 'unknown'}%.\n\nWhat they said (speech-to-text, may contain recognition errors):\n${result.transcript}`,
      'You are a warm, direct speaking coach. Give exactly three short, concrete improvements as plain sentences, each on its own line, starting with a verb. Then a line "Tighter version:" followed by a tightened version of what they said, under 120 words, keeping their meaning and voice. No markdown, no bullets, no headings other than that one line.',
      setFeedback,
    )
    setAsking(false)
    if (text === null) toast('Feedback needs an Anthropic key. Add one under Keys.', 'warn')
  }

  const hear = async () => {
    if (!tighter) return
    setSpeaking(true)
    try {
      const how = await speakInMyVoice(tighter, { canClone: !!caps?.voice })
      if (how === 'browser' && caps?.voice) toast('Played with the browser voice. Record your voice to hear it as you.')
    } finally {
      setSpeaking(false)
    }
  }

  return (
    <motion.section
      className="fixed inset-x-0 bottom-0 z-10 max-h-[100dvh] overflow-y-auto p-4 pt-20 sm:p-10"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, filter: 'blur(8px)' }}
    >
      <div className="glass max-w-[46rem] rounded-[var(--radius-panel)] p-6 sm:p-8">
        <p className={`text-lg ${pace.tone}`}>{result.words < 5 ? 'We didn’t catch much. Try again a bit closer to the mic.' : pace.label}</p>
        <p className="display mt-1 text-[clamp(3.4rem,11vw,6.5rem)] tabular-nums [font-variation-settings:'opsz'_96,'wdth'_78]">
          {result.wpm} <span className="text-[0.3em] font-semibold tracking-normal text-text/70">words a minute</span>
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-muted">Time</dt>
            <dd className="text-xl font-semibold tabular-nums">{formatTime(result.durationMs)}</dd>
          </div>
          <div>
            <dt className="text-muted">Filler words</dt>
            <dd className="text-xl font-semibold tabular-nums">{result.fillers}</dd>
          </div>
          <div>
            <dt className="text-muted">Long pauses</dt>
            <dd className="text-xl font-semibold tabular-nums">{result.pauses}</dd>
          </div>
          <div>
            <dt className="text-muted">Eye contact</dt>
            <dd className="text-xl font-semibold tabular-nums">{result.eyeContact == null ? '–' : `${result.eyeContact}%`}</dd>
          </div>
        </dl>
        {result.transcript && (
          <details className="mt-5">
            <summary className="cursor-pointer text-sm text-muted">What we heard</summary>
            <p className="mt-2 max-h-48 overflow-y-auto text-sm leading-relaxed text-text/85">
              <Highlighted text={result.transcript} />
            </p>
          </details>
        )}

        {feedback && (
          <div className="mt-5 space-y-3 border-t border-line pt-5">
            {notes && <p className="whitespace-pre-line text-base leading-relaxed">{notes}</p>}
            {tighter && (
              <blockquote className="border-l-2 border-aura pl-4 text-base leading-relaxed text-text/85">{tighter}</blockquote>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-2">
          <button className="btn btn-aura h-11 px-6" onClick={onAgain}>
            Go again
          </button>
          {caps?.llm && result.words >= 5 && !tighter && (
            <button className="btn h-11 border border-line" disabled={asking} onClick={getFeedback}>
              {asking ? 'Listening back…' : 'Get feedback from Claude'}
            </button>
          )}
          {tighter && (
            <button className="btn h-11 border border-line" disabled={speaking || asking} onClick={hear}>
              {speaking ? 'Playing…' : caps?.voice ? 'Hear it in your voice' : 'Hear the tighter version'}
            </button>
          )}
          <button className="btn h-11" onClick={onEdit}>
            {mode === 'script' ? 'Edit script' : 'Change question'}
          </button>
        </div>
      </div>
    </motion.section>
  )
}
