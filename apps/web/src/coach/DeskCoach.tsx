import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { createFocusSession, deskCoachGraph, type FocusEvent, type FocusSnapshot, type PostureSnapshot, type PostureState } from '@singularity/nodes'
import { engine } from '../engine/engine'
import { useStore } from '../store'
import { listSessions, saveSession, type Session } from './api'
import { CoachTopBar, Segmented, formatTime } from './CoachLayout'
import { History } from './History'
import { useNodeValue } from './hooks'
import { getPref, setPref } from '../lib/prefs'

type Phase = 'setup' | 'calibrate' | 'work' | 'report'
type Plan = '25' | '50' | 'off'
type OnOff = 'on' | 'off'

const PLANS: Record<Plan, { focusMin: number; breakMin: number; label: string }> = {
  '25': { focusMin: 25, breakMin: 5, label: '25 min, then 5' },
  '50': { focusMin: 50, breakMin: 10, label: '50 min, then 10' },
  off: { focusMin: 0, breakMin: 5, label: 'No timer' },
}
const SETTINGS_KEY = 'desk'
/** Below this gaze score your eyes count as off the screen. */
const LOOKING_AWAY = 0.45
const NUDGE_SHOW_MS = 7000

const POSTURE_LABEL: Record<PostureState, { label: string; tone: string }> = {
  good: { label: 'Sitting well', tone: 'text-cat-transform' },
  'leaning-in': { label: 'Leaning in', tone: 'text-cat-fx' },
  slouching: { label: 'Slouching', tone: 'text-cat-fx' },
  tilted: { label: 'Head tilted', tone: 'text-cat-ai' },
  away: { label: 'Away', tone: 'text-muted' },
}

const pipSupported = () => typeof documentPictureInPicture !== 'undefined'

interface Settings {
  plan: Plan
  eyeBreaks: OnOff
  voice: OnOff
}

function loadSettings(): Settings {
  try {
    return { plan: '25', eyeBreaks: 'on', voice: 'off', ...JSON.parse(getPref(SETTINGS_KEY) ?? '{}') }
  } catch {
    return { plan: '25', eyeBreaks: 'on', voice: 'off' }
  }
}

/** Live numbers the work view shows, refreshed a few times a second by the tick loop. */
interface View {
  posture: PostureSnapshot | null
  focus: FocusSnapshot | null
  lookingAway: boolean
}

interface Totals {
  startedAt: number
  nudges: number
  blinkSamples: number[]
}

/** A soft two-note chime; a falling one for "back to work". */
function chime(rising = true) {
  try {
    const ctx = engine.services.media.audioContext()
    const notes = rising ? [660, 880] : [880, 660]
    notes.forEach((f, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      const at = ctx.currentTime + i * 0.16
      o.frequency.value = f
      o.type = 'sine'
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(0.12, at + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.5)
      o.connect(g).connect(ctx.destination)
      o.start(at)
      o.stop(at + 0.55)
    })
  } catch {
    // No audio is fine.
  }
}

const durationLabel = (ms: number) => {
  const min = Math.round(ms / 60_000)
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`
}

export function DeskCoach() {
  const [settings, setSettingsState] = useState(loadSettings)
  const setSettings = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch }
    setPref(SETTINGS_KEY, JSON.stringify(next))
    setSettingsState(next)
  }
  const [phase, setPhase] = useState<Phase>('setup')
  const [error, setError] = useState<string | null>(null)
  const [history, setHistory] = useState<Session[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [view, setView] = useState<View>({ posture: null, focus: null, lookingAway: false })
  const [nudge, setNudge] = useState<{ text: string; at: number } | null>(null)
  const [pip, setPip] = useState<Window | null>(null)
  const [report, setReport] = useState<{ posture: PostureSnapshot | null; focus: FocusSnapshot | null; totals: Totals } | null>(null)
  const started = useStore((s) => s.started)
  const session = useRef<ReturnType<typeof createFocusSession> | null>(null)
  const totals = useRef<Totals>({ startedAt: 0, nudges: 0, blinkSamples: [] })
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const pipRef = useRef<Window | null>(null)
  pipRef.current = pip

  useEffect(() => {
    void listSessions('desk').then(setHistory)
  }, [])

  const graph = useMemo(() => deskCoachGraph(), [])
  useEffect(() => {
    useStore.getState().set({ graph: structuredClone(graph), title: 'Desk Guardian', tagline: '', slug: null, selected: null })
  }, [graph])

  const start = async () => {
    setError(null)
    try {
      await engine.services.media.camera({ width: 640, height: 480 })
      engine.services.media.audioContext()
      useStore.getState().set({ started: true })
      engine.apply(useStore.getState().graph, true)
      // Without a pop-out window, system notifications are the only way to reach you in another tab.
      if (!pipSupported() && 'Notification' in window && Notification.permission === 'default') void Notification.requestPermission()
      setPhase('calibrate')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The camera could not be opened.')
    }
  }

  // Keep the nodes running when this tab is hidden: from the pop-out's frames if there is one.
  useEffect(() => {
    if (phase !== 'work') return
    return engine.keepTicking(pip, 6)
  }, [phase, pip])

  // The work loop runs on every engine tick (not React's frames), so it carries on in the background.
  useEffect(() => {
    if (phase !== 'work') return
    const plan = PLANS[settings.plan]
    session.current = createFocusSession({
      focusMs: plan.focusMin * 60_000,
      breakMs: plan.breakMin * 60_000,
      eyeBreakEveryMs: settings.eyeBreaks === 'on' ? 20 * 60_000 : 0,
      eyeBreakMs: 20_000,
    })
    totals.current = { startedAt: performance.now(), nudges: 0, blinkSamples: [] }
    let shownAt = 0
    let sampledAt = 0
    const say = (text: string) => {
      if (settingsRef.current.voice !== 'on' || typeof speechSynthesis === 'undefined') return
      speechSynthesis.cancel()
      speechSynthesis.speak(new SpeechSynthesisUtterance(text))
    }
    const notify = (text: string) => {
      if (!document.hidden || pipRef.current || !('Notification' in window) || Notification.permission !== 'granted') return
      new Notification('Desk Guardian', { body: text, tag: 'desk', silent: true })
    }
    const announce = (text: string, rising = true) => {
      chime(rising)
      say(text)
      notify(text)
      setNudge({ text, at: performance.now() })
    }
    const MESSAGES: Record<FocusEvent, [string, boolean]> = {
      'focus-done': ['Focus block done. Stand up and stretch.', true],
      'break-done': ['Break’s over. Back to it.', false],
      'eye-break': ['Eye break: look at something far away for 20 seconds.', true],
      'eye-break-done': ['Eyes rested. Carry on.', false],
    }
    const off = engine.onTick((time) => {
      const posture = engine.value<PostureSnapshot>('posture', 'stats') ?? null
      const gaze = engine.value<number | null>('face', 'gaze')
      const lookingAway = typeof gaze !== 'number' || gaze < LOOKING_AWAY
      const focus = session.current!.update({ present: posture?.present ?? false, lookingAway }, time)
      for (const e of focus.events) announce(...MESSAGES[e])
      if (posture?.nudge && focus.mode === 'focus') {
        totals.current.nudges++
        announce(posture.nudge.text)
      }
      if (posture?.blinkRate != null && time - sampledAt > 10_000) {
        sampledAt = time
        totals.current.blinkSamples.push(posture.blinkRate)
      }
      if (time - shownAt > 200 || focus.events.length) {
        shownAt = time
        setView({ posture, focus, lookingAway })
      }
    })
    return off
  }, [phase])

  useEffect(() => {
    if (!nudge) return
    const t = setTimeout(() => setNudge(null), NUDGE_SHOW_MS)
    return () => clearTimeout(t)
  }, [nudge])

  const popOut = async () => {
    if (!pipSupported() || pip) return
    try {
      const w = await documentPictureInPicture!.requestWindow({ width: 340, height: 220 })
      copyStyles(w.document)
      w.addEventListener('pagehide', () => setPip(null))
      setPip(w)
    } catch {
      setError('The browser wouldn’t open the pop-out window.')
    }
  }

  const end = () => {
    const posture = engine.value<PostureSnapshot>('posture', 'stats') ?? null
    const focus = view.focus
    pip?.close()
    setPip(null)
    setReport({ posture, focus, totals: totals.current })
    setPhase('report')
    const focusedMs = focus?.focusedMs ?? 0
    if (focusedMs > 60_000) {
      const samples = totals.current.blinkSamples
      void saveSession({
        kind: 'desk',
        detail: settings.plan,
        value: Math.round(focusedMs / 60_000),
        score: posture?.score ?? null,
        durationMs: Math.round(performance.now() - totals.current.startedAt),
        data: {
          blinkRate: samples.length ? Math.round(samples.reduce((a, b) => a + b, 0) / samples.length) : null,
          eyeBreaks: focus?.eyeBreaks ?? 0,
          blocks: focus?.blocks ?? 0,
          nudges: totals.current.nudges,
        },
      }).then(() => listSessions('desk').then(setHistory))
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
        {phase === 'setup' && <Setup key="setup" settings={settings} setSettings={setSettings} started={started} error={error} onStart={() => void start()} />}
        {phase === 'calibrate' && <Calibrate key="calibrate" onDone={() => setPhase('work')} />}
        {phase === 'work' && (
          <Work
            key="work"
            view={view}
            plan={settings.plan}
            pip={pip}
            onPopOut={() => void popOut()}
            onBreak={() => session.current?.takeBreak()}
            onSkip={() => session.current?.skip()}
            onRecalibrate={() => setPhase('calibrate')}
            onEnd={end}
          />
        )}
        {phase === 'report' && report && <Report key="report" {...report} onAgain={() => setPhase('calibrate')} onSettings={() => setPhase('setup')} />}
      </AnimatePresence>

      <AnimatePresence>
        {nudge && phase === 'work' && (
          <motion.div
            key={nudge.at}
            role="status"
            className="glass fixed inset-x-4 top-20 z-30 mx-auto max-w-md rounded-full px-5 py-3 text-center text-lg font-semibold sm:top-6"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            {nudge.text}
          </motion.div>
        )}
      </AnimatePresence>

      {pip &&
        createPortal(
          <PipPanel view={view} nudge={nudge?.text ?? null} onBreak={() => session.current?.takeBreak()} onSkip={() => session.current?.skip()} />,
          pip.document.body,
        )}

      <History
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        sessions={history}
        groups={{ '25': '25-minute blocks', '50': '50-minute blocks', off: 'No timer' }}
        unit={() => 'min focused'}
      />
    </>
  )
}

/** The pop-out is a separate document: it needs the app's styles copied in. */
function copyStyles(target: Document) {
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const style = target.createElement('style')
      style.textContent = Array.from(sheet.cssRules)
        .map((r) => r.cssText)
        .join('\n')
      target.head.append(style)
    } catch {
      if (sheet.href) {
        const link = target.createElement('link')
        link.rel = 'stylesheet'
        link.href = sheet.href
        target.head.append(link)
      }
    }
  }
  target.documentElement.style.cssText = document.documentElement.style.cssText
  target.body.className = 'bg-ink text-text antialiased overflow-hidden'
  target.title = 'Desk Guardian'
}

function Panel({ children }: { children: ReactNode }) {
  return (
    <motion.section
      className="fixed inset-x-0 bottom-0 z-10 max-h-[100dvh] overflow-y-auto p-4 pt-20 sm:p-10"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20, filter: 'blur(8px)' }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.section>
  )
}

function Setup({ settings, setSettings, started, error, onStart }: { settings: Settings; setSettings: (p: Partial<Settings>) => void; started: boolean; error: string | null; onStart: () => void }) {
  return (
    <Panel>
      <div className="max-w-[46rem]">
        <h1 className="display text-[clamp(2.8rem,9vw,6.5rem)]">Desk Guardian</h1>
        <p className="mt-3 max-w-[36rem] text-lg text-text/80 [font-variation-settings:'wdth'_90]">
          Sit well without thinking about it. It notices slouching, leaning in and staring, keeps your focus timer honest, and makes sure you actually rest your eyes.
        </p>
        <div className="mt-6 space-y-3">
          <Segmented
            label="Focus"
            value={settings.plan}
            options={(Object.keys(PLANS) as Plan[]).map((p) => ({ value: p, label: PLANS[p].label }))}
            onChange={(plan) => setSettings({ plan })}
          />
          <Segmented
            label="Eyes"
            value={settings.eyeBreaks}
            options={[
              { value: 'on', label: 'Eye break every 20 min' },
              { value: 'off', label: 'No eye breaks' },
            ]}
            onChange={(eyeBreaks) => setSettings({ eyeBreaks })}
          />
          <Segmented
            label="Voice"
            value={settings.voice}
            options={[
              { value: 'off', label: 'Chime only' },
              { value: 'on', label: 'Say it out loud' },
            ]}
            onChange={(voice) => setSettings({ voice })}
          />
        </div>
        <div className="mt-7">
          <button className="btn btn-aura h-13 px-7 text-base" onClick={onStart}>
            {started ? 'Start' : 'Turn on camera and start'}
          </button>
        </div>
        {error && (
          <p className="mt-4 text-sm text-cat-fx" role="alert">
            {error}
          </p>
        )}
        <p className="mt-5 max-w-[38rem] text-sm text-muted">
          Everything runs on this device and nothing is recorded; only the day’s totals are saved.{' '}
          {pipSupported()
            ? 'Pop it out into a small always-on-top window and get on with your work.'
            : 'This browser can’t pop it out into its own window, so keep this tab visible (Chrome and Edge can).'}
        </p>
      </div>
    </Panel>
  )
}

function Calibrate({ onDone }: { onDone: () => void }) {
  const stats = useNodeValue<PostureSnapshot>('posture', 'stats', 15)
  const asked = useRef(false)
  const faceSince = useRef<number | null>(null)

  useEffect(() => {
    asked.current = false
    void engine.action('posture', 'reset')
  }, [])

  useEffect(() => {
    if (!stats) return
    if (stats.present && stats.distance !== null) faceSince.current ??= performance.now()
    else faceSince.current = null
    // Start once a face has been steady for a moment.
    if (!asked.current && faceSince.current !== null && performance.now() - faceSince.current > 800) {
      asked.current = true
      void engine.action('posture', 'calibrate')
    }
    if (stats.calibrated) onDone()
  }, [stats])

  const progress = stats?.calibrated ? 1 : asked.current ? (stats?.calibration ?? 0) : 0
  return (
    <Panel>
      <div className="max-w-[40rem]">
        <p className="text-lg text-text/80">{faceSince.current === null ? 'Move into view of the camera.' : 'Hold still…'}</p>
        <h2 className="display mt-1 text-[clamp(2.4rem,7vw,4.8rem)] leading-[0.95]">Sit the way you want to sit.</h2>
        <p className="mt-3 max-w-[34rem] text-text/80">Back straight, shoulders down, screen at eye level about an arm’s length away. This is what it measures you against.</p>
        <div className="mt-6 h-2 max-w-sm overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <div className="h-full rounded-full bg-aura transition-[width] duration-200" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>
    </Panel>
  )
}

function focusHeadline(f: FocusSnapshot | null) {
  if (!f) return 'Starting…'
  if (f.mode === 'break') return 'Break'
  if (f.mode === 'eye-break') return 'Eye break'
  if (f.paused) return 'Paused while you’re away'
  return f.remainingMs === null ? 'At your desk' : 'Focus'
}

function Work(props: {
  view: View
  plan: Plan
  pip: Window | null
  onPopOut: () => void
  onBreak: () => void
  onSkip: () => void
  onRecalibrate: () => void
  onEnd: () => void
}) {
  const { posture, focus, lookingAway } = props.view
  const p = POSTURE_LABEL[posture?.state ?? 'good']
  const big = focus?.mode === 'eye-break' ? Math.ceil(focus.eyeBreakLeftMs / 1000).toString() : focus?.remainingMs != null ? formatTime(focus.remainingMs) : formatTime(focus?.focusedMs ?? 0)
  return (
    <Panel>
      <div className="max-w-[56rem]">
        <p className="text-lg text-text/80">{focusHeadline(focus)}</p>
        <p className="display tabular-nums leading-[0.85] text-[clamp(5rem,min(30vh,26vw),15rem)] [font-variation-settings:'opsz'_96,'wdth'_78]">{big}</p>
        {focus?.mode === 'eye-break' && (
          <p className="mt-2 text-lg">{lookingAway ? 'Good. Keep looking at something far away.' : 'Look away from the screen, at something at least 6 metres away. It only counts down while you do.'}</p>
        )}
        <div className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
          <Meter label="Posture" value={p.label} tone={p.tone} />
          <Meter label="Sitting well" value={`${posture?.score ?? 100}%`} />
          <Meter label="Blinks a minute" value={posture?.blinkRate != null ? String(posture.blinkRate) : '…'} tone={posture?.blinkRate != null && posture.blinkRate < 8 ? 'text-cat-fx' : undefined} />
          <Meter label="From the screen" value={posture?.distance != null ? `~${Math.round(posture.distance)} cm` : '–'} tone={posture?.distance != null && posture.distance < 45 ? 'text-cat-fx' : undefined} />
        </div>
        <div className="mt-7 flex flex-wrap gap-2">
          {pipSupported() && !props.pip && (
            <button className="btn btn-aura h-11 px-6" onClick={props.onPopOut}>
              Pop out
            </button>
          )}
          {focus?.mode === 'focus' ? (
            <button className="btn h-11 border border-line" onClick={props.onBreak}>
              Take a break now
            </button>
          ) : (
            <button className="btn h-11 border border-line" onClick={props.onSkip}>
              {focus?.mode === 'eye-break' ? 'Skip eye break' : 'End break'}
            </button>
          )}
          <button className="btn h-11" onClick={props.onRecalibrate}>
            Recalibrate
          </button>
          <button className="btn h-11" onClick={props.onEnd}>
            End session
          </button>
        </div>
        <p className="mt-4 text-sm text-muted">
          {props.pip
            ? 'Running in the pop-out window. You can switch to other tabs and apps.'
            : pipSupported()
              ? 'Pop it out to keep it on top while you work in other tabs and apps.'
              : 'Keep this tab visible: browsers slow down hidden tabs.'}
        </p>
      </div>
    </Panel>
  )
}

function Meter({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="min-w-[6rem]">
      <p className="text-xs text-text/60">{label}</p>
      <p className={`text-2xl font-bold tabular-nums leading-tight ${tone ?? ''}`}>{value}</p>
    </div>
  )
}

/** The always-on-top window: the same live numbers, small. */
function PipPanel({ view, nudge, onBreak, onSkip }: { view: View; nudge: string | null; onBreak: () => void; onSkip: () => void }) {
  const { posture, focus, lookingAway } = view
  const p = POSTURE_LABEL[posture?.state ?? 'good']
  const videoRef = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    void engine.services.media.camera({ width: 640, height: 480 }).then((stream) => {
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        void videoRef.current.play().catch(() => {})
      }
    })
  }, [])
  const big = focus?.mode === 'eye-break' ? `${Math.ceil(focus.eyeBreakLeftMs / 1000)}` : focus?.remainingMs != null ? formatTime(focus.remainingMs) : formatTime(focus?.focusedMs ?? 0)
  return (
    <div className="flex h-screen select-none gap-3 p-3">
      <video ref={videoRef} muted playsInline className="h-full w-[38%] shrink-0 rounded-xl object-cover [transform:scaleX(-1)]" />
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="truncate text-sm text-text/70">{focusHeadline(focus)}</p>
        <p className="display tabular-nums text-[2.6rem] leading-none [font-variation-settings:'opsz'_96,'wdth'_78]">{big}</p>
        <p className={`mt-1 truncate font-semibold ${p.tone}`}>{p.label}</p>
        <p className="truncate text-xs text-muted">
          {posture?.blinkRate != null ? `${posture.blinkRate} blinks/min` : 'Counting blinks…'}
          {posture?.distance != null ? `, ~${Math.round(posture.distance)} cm` : ''}
        </p>
        <div className="mt-auto">
          {nudge ? (
            <p className="rounded-lg bg-white/10 px-2 py-1 text-sm leading-snug">{nudge}</p>
          ) : focus?.mode === 'eye-break' ? (
            <p className="text-sm leading-snug">{lookingAway ? 'Keep looking far away.' : 'Look away from the screen.'}</p>
          ) : (
            <button className="btn -ml-2 h-8 px-2 text-sm" onClick={focus?.mode === 'focus' ? onBreak : onSkip}>
              {focus?.mode === 'focus' ? 'Take a break' : 'Back to work'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function Report({ posture, focus, totals, onAgain, onSettings }: { posture: PostureSnapshot | null; focus: FocusSnapshot | null; totals: Totals; onAgain: () => void; onSettings: () => void }) {
  const blinks = totals.blinkSamples.length ? Math.round(totals.blinkSamples.reduce((a, b) => a + b, 0) / totals.blinkSamples.length) : null
  const score = posture?.score ?? null
  return (
    <Panel>
      <div className="glass max-w-[40rem] rounded-[var(--radius-panel)] p-6 sm:p-8">
        <p className="text-lg text-text/80">{score === null ? 'Session over.' : score >= 80 ? 'You sat well.' : score >= 55 ? 'Not bad. Your posture slipped now and then.' : 'Your posture slipped a lot. Tomorrow’s another go.'}</p>
        <p className="display mt-1 text-[clamp(3.4rem,11vw,6.5rem)] tabular-nums [font-variation-settings:'opsz'_96,'wdth'_78]">
          {score ?? '–'}
          <span className="text-[0.3em] font-semibold tracking-normal text-text/70">% sitting well</span>
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
          <Stat label="Focused" value={durationLabel(focus?.focusedMs ?? 0)} />
          <Stat label="Blinks a minute" value={blinks !== null ? String(blinks) : '–'} />
          <Stat label="Eye breaks" value={String(focus?.eyeBreaks ?? 0)} />
          <Stat label="Nudges" value={String(totals.nudges)} />
        </dl>
        <p className="mt-4 text-sm text-muted">Around 15 blinks a minute is normal; screens tend to halve it.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <button className="btn btn-aura h-11 px-6" onClick={onAgain}>
            Start again
          </button>
          <button className="btn h-11" onClick={onSettings}>
            Settings
          </button>
        </div>
      </div>
    </Panel>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-text/60">{label}</dt>
      <dd className="text-xl font-bold tabular-nums">{value}</dd>
    </div>
  )
}
