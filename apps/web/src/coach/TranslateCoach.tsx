import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { coverScale, findLanguage, LANGUAGES, translateCoachGraph, type LandmarksValue, type TranslateVia } from '@singularity/nodes'
import { engine } from '../engine/engine'
import { useStore } from '../store'
import { listSessions, saveSession, type Session } from './api'
import { CoachTopBar, Segmented } from './CoachLayout'
import { History } from './History'
import { speechRecognition, useNodeValue, useWakeLock } from './hooks'
import { getPref, setPref } from '../lib/prefs'

type Phase = 'setup' | 'active'
type Mode = 'subtitles' | 'conversation'
type Side = 'a' | 'b'
type Readiness = 'checking' | 'device' | 'download' | 'claude' | 'none'

interface Message {
  by: Side
  original: string
  translated: string
}

const SETTINGS_KEY = 'translate'
const isLight = () => matchMedia('(pointer: coarse)').matches

function loadSettings(): { from: string; to: string; mode: Mode } {
  const lang = (navigator.language || 'en').slice(0, 2)
  const from = LANGUAGES.some((l) => l.code === lang) ? lang : 'en'
  const fallback = { from, to: from === 'es' ? 'en' : 'es', mode: (isLight() ? 'conversation' : 'subtitles') as Mode }
  try {
    return { ...fallback, ...JSON.parse(getPref(SETTINGS_KEY) ?? '{}') }
  } catch {
    return fallback
  }
}

/** Says `text` in `code`'s language with a matching browser voice, muting the recogniser meanwhile. */
function speak(text: string, code: string) {
  if (typeof speechSynthesis === 'undefined' || !text) return false
  const locale = findLanguage(code).locale
  const voices = speechSynthesis.getVoices()
  const voice = voices.find((v) => v.lang === locale) ?? voices.find((v) => v.lang.toLowerCase().startsWith(code))
  if (!voice && voices.length) return false
  const u = new SpeechSynthesisUtterance(text)
  u.lang = locale
  if (voice) u.voice = voice
  const media = engine.services.media
  u.onstart = () => (media.speakingUntil = Infinity)
  u.onend = u.onerror = () => (media.speakingUntil = performance.now() + 400)
  speechSynthesis.cancel()
  speechSynthesis.speak(u)
  return true
}

/** What the browser can do for a pair without downloading anything yet. */
async function checkReadiness(from: string, to: string, hasClaude: boolean): Promise<Readiness> {
  if (typeof Translator !== 'undefined') {
    const a = await Translator.availability({ sourceLanguage: from, targetLanguage: to }).catch(() => 'unavailable' as const)
    if (a === 'available') return 'device'
    if (a !== 'unavailable') return 'download'
  }
  return hasClaude ? 'claude' : 'none'
}

const READINESS_NOTE: Record<Readiness, string> = {
  checking: 'Checking what this browser can do…',
  device: 'Translated on this device: private, free and offline.',
  download: 'The language pack downloads once when you start, then translation runs on this device.',
  claude: 'This browser has no on-device translator, so finished sentences are translated by Claude on the server.',
  none: 'This browser can’t translate on the device. Use Chrome on a computer, or add a Claude key under Keys.',
}

export function TranslateCoach() {
  const [settings, setSettingsState] = useState(loadSettings)
  const setSettings = (patch: Partial<typeof settings>) => {
    const next = { ...settings, ...patch }
    setPref(SETTINGS_KEY, JSON.stringify(next))
    setSettingsState(next)
  }
  const { from, to, mode } = settings
  const [phase, setPhase] = useState<Phase>('setup')
  const [speaker, setSpeaker] = useState<Side>('a')
  const [readiness, setReadiness] = useState<Readiness>('checking')
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [history, setHistory] = useState<Session[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [aloud, setAloud] = useState(mode === 'conversation')
  const caps = useStore((s) => s.caps)
  const started = useStore((s) => s.started)
  const canListen = useMemo(() => !!speechRecognition(), [])
  const light = useMemo(isLight, [])
  const startedAt = useRef(0)
  const via = useRef<TranslateVia>('none')

  useEffect(() => {
    void listSessions('translate').then(setHistory)
  }, [])

  useEffect(() => {
    let live = true
    setReadiness('checking')
    void checkReadiness(from, to, !!caps?.llm).then((r) => live && setReadiness(r))
    return () => void (live = false)
  }, [from, to, caps?.llm])

  // The speaker decides the direction: side a speaks `from`, side b answers in `to`.
  const [src, dst] = speaker === 'a' ? [from, to] : [to, from]
  const graph = useMemo(() => translateCoachGraph({ from: src, to: dst, locale: findLanguage(src).locale, mode, light }), [src, dst, mode, light])
  useEffect(() => {
    useStore.getState().set({ graph: structuredClone(graph), title: 'Live Translator', tagline: '', slug: null, selected: null })
    if (phase === 'active') engine.apply(useStore.getState().graph, true)
  }, [graph])

  const start = async () => {
    setError(null)
    try {
      // Straight from the click: browsers only allow a language-pack download right after one.
      const pairs = mode === 'conversation' ? [[from, to], [to, from]] : [[from, to]]
      for (const [a, b] of pairs) {
        via.current = await engine.services.translate.prepare(a, b, (p) => setProgress(p))
        if (via.current === 'none') throw new Error(READINESS_NOTE.none)
      }
      setProgress(null)
      await Promise.all([mode === 'subtitles' ? engine.services.media.camera({ width: light ? 640 : 1280, height: light ? 480 : 720 }) : null, engine.services.media.mic()])
      engine.services.media.audioContext()
      useStore.getState().set({ started: true })
      engine.apply(useStore.getState().graph, true)
      setMessages([])
      setSpeaker('a')
      setAloud(mode === 'conversation')
      startedAt.current = performance.now()
      setPhase('active')
    } catch (err) {
      setProgress(null)
      setError(err instanceof Error ? err.message : 'The microphone could not be opened.')
    }
  }

  const stop = () => {
    speechSynthesis?.cancel()
    setPhase('setup')
    if (messages.length) {
      void saveSession({
        kind: 'translate',
        detail: `${from}-${to}`,
        value: messages.length,
        score: null,
        durationMs: Math.round(performance.now() - startedAt.current),
        // Only counts: what was said never leaves this page.
        data: { mode, via: via.current },
      }).then(() => listSessions('translate').then(setHistory))
    }
  }

  const onFinal = (m: Message) => {
    setMessages((list) => [...list.slice(-40), m])
    if (aloud) speak(m.translated, m.by === 'a' ? to : from)
  }

  useWakeLock(phase === 'active')

  const pairLabel = (detail: string) => {
    const [a, b] = detail.split('-')
    return `${findLanguage(a).name} → ${findLanguage(b).name}`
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
            from={from}
            to={to}
            mode={mode}
            onChange={setSettings}
            readiness={readiness}
            progress={progress}
            canListen={canListen}
            started={started}
            error={error}
            onStart={() => void start()}
          />
        )}
        {phase === 'active' && mode === 'subtitles' && (
          <Subtitles key="subtitles" from={from} to={to} aloud={aloud} setAloud={setAloud} onFinal={onFinal} onStop={stop} via={via.current} />
        )}
        {phase === 'active' && mode === 'conversation' && (
          <Conversation key="conversation" from={from} to={to} speaker={speaker} setSpeaker={setSpeaker} messages={messages} aloud={aloud} setAloud={setAloud} onFinal={onFinal} onStop={stop} />
        )}
      </AnimatePresence>
      <History
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        sessions={history}
        groups={Object.fromEntries(history.map((h) => [h.detail, pairLabel(h.detail)]))}
        unit={() => 'phrases'}
      />
    </>
  )
}

function LanguageSelect({ label, value, onChange }: { label: string; value: string; onChange: (code: string) => void }) {
  return (
    <label className="block min-w-0 flex-1">
      <span className="text-sm text-muted">{label}</span>
      <select className="field mt-1 h-11 w-full" value={value} onChange={(e) => onChange(e.target.value)}>
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.native === l.name ? l.name : `${l.native} (${l.name})`}
          </option>
        ))}
      </select>
    </label>
  )
}

function Setup(props: {
  from: string
  to: string
  mode: Mode
  onChange: (p: Partial<{ from: string; to: string; mode: Mode }>) => void
  readiness: Readiness
  progress: number | null
  canListen: boolean
  started: boolean
  error: string | null
  onStart: () => void
}) {
  const blocked = !props.canListen || props.readiness === 'none' || props.from === props.to
  return (
    <motion.section
      className="fixed inset-x-0 bottom-0 z-10 max-h-[100dvh] overflow-y-auto p-4 pt-20 sm:p-10"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20, filter: 'blur(8px)' }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="max-w-[44rem]">
        <h1 className="display text-[clamp(2.8rem,9vw,6.5rem)]">Live Translator</h1>
        <p className="mt-3 max-w-[34rem] text-lg text-text/80 [font-variation-settings:'wdth'_90]">
          Speak, and your words appear in another language as you say them.
        </p>
        <div className="mt-6">
          <Segmented
            label="Use"
            value={props.mode}
            options={[
              { value: 'subtitles', label: 'Subtitles beside my face' },
              { value: 'conversation', label: 'Conversation, phone between us' },
            ]}
            onChange={(mode) => props.onChange({ mode })}
          />
        </div>
        <div className="mt-5 flex items-end gap-2">
          <LanguageSelect label={props.mode === 'conversation' ? 'You speak' : 'I speak'} value={props.from} onChange={(from) => props.onChange({ from })} />
          <button className="btn mb-0.5 h-10 shrink-0 px-3" aria-label="Swap languages" onClick={() => props.onChange({ from: props.to, to: props.from })}>
            ⇄
          </button>
          <LanguageSelect label={props.mode === 'conversation' ? 'They speak' : 'Translate into'} value={props.to} onChange={(to) => props.onChange({ to })} />
        </div>
        <p className="mt-3 max-w-[38rem] text-sm text-text/75" role="status">
          {props.from === props.to ? 'Pick two different languages.' : READINESS_NOTE[props.readiness]}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button className="btn btn-aura h-13 px-7 text-base" onClick={props.onStart} disabled={blocked || props.progress !== null}>
            {props.progress !== null ? `Downloading language pack ${Math.round(props.progress * 100)}%` : props.started ? 'Start' : props.mode === 'subtitles' ? 'Turn on camera and mic and start' : 'Turn on mic and start'}
          </button>
        </div>
        {props.error && (
          <p className="mt-4 text-sm text-cat-fx" role="alert">
            {props.error}
          </p>
        )}
        <p className="mt-5 max-w-[40rem] text-sm text-muted">
          {props.canListen
            ? 'Speech is turned into text by your browser’s recogniser, which in Chrome runs on Google’s servers. Nothing you say is saved.'
            : 'This browser can’t turn speech into text. Use Chrome or Edge.'}
        </p>
      </div>
    </motion.section>
  )
}

/** Watches the translator and the recogniser, and reports each finished translation once. */
function useTranslation(by: Side, onFinal: (m: Message) => void) {
  const translated = useNodeValue<string>('translate', 'text', 20)
  const source = useNodeValue<string>('translate', 'source', 20)
  const partial = useNodeValue<string>('translate', 'partial', 20) ?? ''
  const heard = useNodeValue<string>('stt', 'partial', 20) ?? ''
  const heardFinal = useNodeValue<string>('stt', 'text', 20)
  const seen = useRef<string | undefined>(translated)
  const byRef = useRef(by)
  byRef.current = by
  useEffect(() => {
    if (translated && translated !== seen.current) {
      seen.current = translated
      onFinal({ by: byRef.current, original: source ?? '', translated })
    }
  }, [translated])
  // While someone is mid-sentence, show what's heard so far; after, the finished sentence.
  // The recogniser leaves its last partial in place, so order decides which is newer.
  const order = useRef({ heard: 0, final: 0, n: 0, lastHeard: '', lastFinal: undefined as string | undefined })
  const o = order.current
  if (heard !== o.lastHeard) (o.lastHeard = heard), (o.heard = ++o.n)
  if (heardFinal !== o.lastFinal) (o.lastFinal = heardFinal), (o.final = ++o.n)
  const speaking = !!heard && o.heard > o.final
  return { speaking, heard, partial, translated: translated ?? '', source: source ?? '' }
}

function Subtitles(props: { from: string; to: string; aloud: boolean; setAloud: (v: boolean) => void; onFinal: (m: Message) => void; onStop: () => void; via: TranslateVia }) {
  const t = useTranslation('a', props.onFinal)
  const landmarks = useNodeValue<LandmarksValue>('face', 'landmarks', 30)
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight })
  useEffect(() => {
    const onResize = () => setSize({ w: innerWidth, h: innerHeight })
    addEventListener('resize', onResize)
    return () => removeEventListener('resize', onResize)
  }, [])

  const main = t.speaking && t.partial ? t.partial : t.speaking ? '' : t.translated
  const under = t.speaking ? t.heard : t.source
  const face = landmarks?.points[0]

  // Place the caption beside the face, on whichever side has more room; fall back to the bottom.
  let style: React.CSSProperties = { left: '50%', bottom: '9rem', transform: 'translateX(-50%)', width: 'min(40rem, calc(100vw - 2rem))' }
  if (face && size.w >= 640) {
    const [sx, sy] = coverScale(landmarks!.aspect ?? 16 / 9, size.w / size.h)
    const toScreen = (u: number, v: number) => [(0.5 + (u - 0.5) / sx) * size.w, (0.5 + (v - 0.5) / sy) * size.h]
    const [lx] = toScreen(face[234].x, face[234].y)
    const [rx] = toScreen(face[454].x, face[454].y)
    const [, my] = toScreen(face[13].x, face[13].y)
    const leftEdge = Math.min(lx, rx)
    const rightEdge = Math.max(lx, rx)
    const gap = 28
    const roomRight = size.w - rightEdge - gap - 16
    const roomLeft = leftEdge - gap - 16
    const width = Math.min(520, Math.max(roomRight, roomLeft))
    if (width > 220) {
      const top = Math.min(Math.max(my - 60, 80), size.h - 260)
      style = roomRight >= roomLeft ? { left: rightEdge + gap, top, width } : { left: leftEdge - gap - width, top, width }
    }
  }

  return (
    <motion.div className="fixed inset-0 z-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      {(main || under) && (
        <div className="glass absolute rounded-[1.4rem] px-5 py-4 transition-[left,top,width] duration-300 ease-out" style={style} aria-live="polite">
          {main && (
            <p lang={props.to} className="text-[clamp(1.5rem,3.2vw,2.4rem)] font-bold leading-[1.15] tracking-tight">
              {main}
            </p>
          )}
          {under && (
            <p lang={props.from} className={`text-base leading-snug text-text/65 ${main ? 'mt-2' : 'text-xl text-text/80'}`}>
              {under}
            </p>
          )}
        </div>
      )}
      {!main && !under && <p className="absolute inset-x-0 bottom-36 text-center text-lg text-text/80">Say something in {findLanguage(props.from).name}.</p>}
      <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center gap-2 p-4 sm:p-8">
        <span className="glass rounded-full px-4 py-2 text-sm font-semibold">
          {findLanguage(props.from).name} → {findLanguage(props.to).name}
        </span>
        <button className="btn h-10 border border-line" aria-pressed={props.aloud} onClick={() => props.setAloud(!props.aloud)}>
          Read aloud
        </button>
        <button className="btn h-10" onClick={props.onStop}>
          Stop
        </button>
        <span className="text-xs text-muted">
          {props.via === 'device' ? 'Translating on this device' : 'Translating with Claude'}
        </span>
      </div>
    </motion.div>
  )
}

function Conversation(props: {
  from: string
  to: string
  speaker: Side
  setSpeaker: (s: Side) => void
  messages: Message[]
  aloud: boolean
  setAloud: (v: boolean) => void
  onFinal: (m: Message) => void
  onStop: () => void
}) {
  const t = useTranslation(props.speaker, props.onFinal)
  const live = t.speaking ? { by: props.speaker, original: t.heard, translated: t.partial } : null
  return (
    <motion.div className="fixed inset-0 z-30 flex flex-col bg-ink" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <Half side="b" lang={props.to} flipped active={props.speaker === 'b'} messages={props.messages} live={live} onSpeak={() => props.setSpeaker('b')} />
      <div className="flex items-center justify-center gap-2 border-y border-line px-3 py-2">
        <button className="btn h-9 text-sm" aria-pressed={props.aloud} onClick={() => props.setAloud(!props.aloud)}>
          Read aloud
        </button>
        <button className="btn h-9 text-sm" onClick={props.onStop}>
          Stop
        </button>
      </div>
      <Half side="a" lang={props.from} active={props.speaker === 'a'} messages={props.messages} live={live} onSpeak={() => props.setSpeaker('a')} />
    </motion.div>
  )
}

/** One person's half of the phone: everything in their language, newest at the bottom. */
function Half({ side, lang, flipped, active, messages, live, onSpeak }: { side: Side; lang: string; flipped?: boolean; active: boolean; messages: Message[]; live: Message | null; onSpeak: () => void }) {
  const end = useRef<HTMLDivElement>(null)
  const all = live ? [...messages, live] : messages
  useEffect(() => end.current?.scrollIntoView({ block: 'end' }), [all.length, live?.original, live?.translated])
  const language = findLanguage(lang)
  return (
    <section className={`flex min-h-0 flex-1 flex-col p-4 ${flipped ? 'rotate-180' : ''}`} lang={lang} aria-label={`${language.name} side`}>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
        {all.length === 0 && <p className="pt-6 text-center text-text/60">{active ? 'Listening…' : `Tap below to speak ${language.native}`}</p>}
        {all.slice(-6).map((m, i) => {
          const mine = m.by === side
          const text = mine ? m.original : m.translated
          if (!text) return null
          return (
            <p key={i} className={mine ? 'ml-auto max-w-[80%] text-right text-base text-text/60' : 'max-w-[92%] text-[clamp(1.4rem,6vw,2.2rem)] font-bold leading-tight'}>
              {text}
            </p>
          )
        })}
        <div ref={end} />
      </div>
      <button className={`btn mt-3 h-14 w-full text-lg ${active ? 'btn-aura' : 'border border-line'}`} aria-pressed={active} onClick={onSpeak}>
        {active ? `Listening in ${language.native}` : `Speak ${language.native}`}
      </button>
    </section>
  )
}
