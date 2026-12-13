import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { pulseCoachGraph, type PulseEstimate } from '@singularity/nodes'
import { engine } from '../engine/engine'
import { useStore } from '../store'
import { listSessions, saveSession, type Session } from './api'
import { CoachTopBar, Segmented, formatTime } from './CoachLayout'
import { History } from './History'
import { useNodeValue, useSpeech, useWakeLock } from './hooks'

type Phase = 'setup' | 'measure' | 'breathe' | 'remeasure' | 'summary'
type Stats = PulseEstimate & { face: boolean }

const PATTERNS = {
  box: { label: 'Box breathing', steps: [['Breathe in', 4], ['Hold', 4], ['Breathe out', 4], ['Hold', 4]] },
  relax: { label: '4-7-8', steps: [['Breathe in', 4], ['Hold', 7], ['Breathe out', 8]] },
} as const
type Pattern = keyof typeof PATTERNS

const MEASURE_MS = 25_000
const REMEASURE_MS = 20_000

const median = (xs: number[]) => {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)]
}

/** Collects bpm readings while `active`, so a measurement is the median of a stable stretch. */
function useReadings(stats: Stats | undefined, active: boolean) {
  const readings = useRef<{ t: number; bpm: number }[]>([])
  useEffect(() => {
    if (active && stats?.bpm) readings.current.push({ t: performance.now(), bpm: stats.bpm })
  }, [stats, active])
  return {
    reset: () => (readings.current = []),
    /** Median of the readings in the last `ms`. */
    value: (ms = 8000) => median(readings.current.filter((r) => performance.now() - r.t < ms).map((r) => r.bpm)),
  }
}

export function PulseCoach() {
  const [phase, setPhase] = useState<Phase>('setup')
  const [pattern, setPattern] = useState<Pattern>(() => (localStorage.getItem('singularity.pulse.pattern') as Pattern) ?? 'box')
  const [minutes, setMinutes] = useState(2)
  const [before, setBefore] = useState<number | null>(null)
  const [after, setAfter] = useState<number | null>(null)
  const [history, setHistory] = useState<Session[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const started = useStore((s) => s.started)
  const stats = useNodeValue<Stats>('pulse', 'stats', 30)
  const beat = useNodeValue<number>('pulse', 'pulse', 30) ?? 0
  const speech = useSpeech()
  const light = useMemo(() => matchMedia('(pointer: coarse)').matches, [])
  const phaseStart = useRef(0)
  const sessionStart = useRef(0)
  const readings = useReadings(stats, phase === 'measure' || phase === 'remeasure')

  useEffect(() => {
    void listSessions('pulse').then(setHistory)
  }, [])

  const graph = useMemo(() => pulseCoachGraph({ light }), [light])
  useEffect(() => {
    useStore.getState().set({ graph: structuredClone(graph), title: 'Pulse', tagline: '', slug: null, selected: null })
  }, [graph])

  const enter = (p: Phase) => {
    phaseStart.current = performance.now()
    if (p === 'measure' || p === 'remeasure') {
      readings.reset()
      void engine.action('pulse', 'reset')
    }
    setPhase(p)
  }

  const start = async () => {
    setError(null)
    try {
      await engine.services.media.camera({ width: 1280, height: 720 })
      useStore.getState().set({ started: true })
      engine.apply(useStore.getState().graph, true)
      setBefore(null)
      setAfter(null)
      sessionStart.current = performance.now()
      enter('measure')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The camera could not be opened.')
    }
  }

  const save = (b: number | null, a: number | null, breathed: boolean) => {
    const value = a ?? b
    if (!value) return
    void saveSession({
      kind: 'pulse',
      detail: breathed ? pattern : 'measure',
      value,
      score: Math.round((stats?.quality ?? 0) * 100),
      durationMs: Math.round(performance.now() - sessionStart.current),
      data: { before: b, after: a },
    }).then(() => listSessions('pulse').then(setHistory))
  }

  // The measuring phases end on time; they report the median of the last stable stretch.
  const [, setTick] = useState(0)
  useEffect(() => {
    if (phase !== 'measure' && phase !== 'remeasure') return
    const t = setInterval(() => {
      setTick((n) => n + 1)
      const elapsed = performance.now() - phaseStart.current
      if (phase === 'measure' && elapsed > MEASURE_MS && readings.value()) {
        clearInterval(t)
        setBefore(readings.value())
      }
      if (phase === 'remeasure' && elapsed > REMEASURE_MS) {
        clearInterval(t)
        const a = readings.value()
        setAfter(a)
        save(before, a, true)
        setPhase('summary')
        speech.say(a && before ? `Your heart rate went from ${before} to ${a}.` : 'Done.')
      }
    }, 250)
    return () => clearInterval(t)
  }, [phase])

  useWakeLock(phase !== 'setup' && phase !== 'summary')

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
        {phase === 'setup' && (
          <motion.section
            key="setup"
            className="fixed inset-x-0 bottom-0 z-10 max-h-[100dvh] overflow-y-auto p-4 pt-20 sm:p-10"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, filter: 'blur(8px)' }}
          >
            <div className="max-w-[44rem]">
              <h1 className="display text-[clamp(3.2rem,11vw,7.5rem)]">Pulse</h1>
              <p className="mt-3 max-w-[36rem] text-lg text-text/80 [font-variation-settings:'wdth'_90]">
                Your camera can see your heartbeat in the colour of your skin. Measure it, breathe with the particles for a couple of minutes, and see what changes.
              </p>
              <div className="mt-6 flex flex-col gap-2.5">
                <Segmented
                  label="Breathing"
                  value={pattern}
                  options={Object.entries(PATTERNS).map(([value, p]) => ({ value: value as Pattern, label: p.label }))}
                  onChange={(p) => {
                    localStorage.setItem('singularity.pulse.pattern', p)
                    setPattern(p)
                  }}
                />
                <Segmented label="For" value={String(minutes)} options={[1, 2, 3, 5].map((m) => ({ value: String(m), label: `${m} min` }))} onChange={(m) => setMinutes(Number(m))} />
              </div>
              <ul className="mt-6 space-y-1 text-base text-text/85">
                <li>Sit still with your face in even light, facing a window or lamp.</li>
                <li>Keep your forehead and cheeks clear of hair.</li>
              </ul>
              <div className="mt-7 flex flex-wrap items-center gap-4">
                <button className="btn btn-aura h-13 px-7 text-base" onClick={() => (started ? enter('measure') : void start())}>
                  {started ? 'Measure my pulse' : 'Turn on camera and measure'}
                </button>
              </div>
              {error && (
                <p className="mt-4 text-sm text-cat-fx" role="alert">
                  {error}
                </p>
              )}
              <p className="mt-5 text-sm text-muted">Runs on this device; no video leaves your browser. For curiosity and relaxation only: not a medical device.</p>
            </div>
          </motion.section>
        )}

        {(phase === 'measure' || phase === 'remeasure') && (
          <Measuring
            key={phase}
            stats={stats}
            beat={beat}
            elapsed={performance.now() - phaseStart.current}
            total={phase === 'measure' ? MEASURE_MS : REMEASURE_MS}
            title={phase === 'measure' ? 'Measuring' : 'Measuring again'}
            result={phase === 'measure' ? before : null}
            onBreathe={() => {
              enter('breathe')
              speech.say('Follow the circle.')
            }}
            onDone={() => {
              save(before, null, false)
              setPhase('summary')
            }}
          />
        )}

        {phase === 'breathe' && (
          <Breathe
            key="breathe"
            pattern={pattern}
            minutes={minutes}
            bpm={stats?.bpm ?? null}
            say={(t) => speech.say(t)}
            onDone={() => {
              enter('remeasure')
              speech.say('Now breathe normally while I measure again.')
            }}
          />
        )}

        {phase === 'summary' && (
          <motion.section
            key="summary"
            className="fixed inset-x-0 bottom-0 z-10 p-4 sm:p-10"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, filter: 'blur(8px)' }}
          >
            <div className="glass max-w-[40rem] rounded-[var(--radius-panel)] p-6 sm:p-8">
              {before && after ? (
                <>
                  <p className="text-lg text-text/80">{after < before ? 'Your heart slowed down.' : after > before ? 'Your heart sped up a little.' : 'Steady as before.'}</p>
                  <p className="display mt-1 text-[clamp(3.4rem,11vw,6.5rem)] tabular-nums [font-variation-settings:'opsz'_96,'wdth'_78]">
                    {before} <span className="text-text/40">→</span> <span className="text-aura">{after}</span>
                    <span className="text-[0.3em] font-semibold tracking-normal text-text/70"> bpm</span>
                  </p>
                </>
              ) : (
                <>
                  <p className="text-lg text-text/80">{before ? 'Your resting pulse.' : 'We couldn’t get a clear reading.'}</p>
                  <p className="display mt-1 text-[clamp(3.4rem,11vw,6.5rem)] tabular-nums [font-variation-settings:'opsz'_96,'wdth'_78]">
                    {before ?? '–'} <span className="text-[0.3em] font-semibold tracking-normal text-text/70">bpm</span>
                  </p>
                  {!before && <p className="mt-2 text-text/80">Try brighter, even light from in front, and keep very still.</p>}
                </>
              )}
              <p className="mt-4 text-sm text-muted">Readings from a camera can be off by a few beats. Check against a watch if you’re curious.</p>
              <div className="mt-6 flex flex-wrap gap-2">
                <button className="btn btn-aura h-11 px-6" onClick={() => enter('measure')}>
                  Measure again
                </button>
                <button className="btn h-11" onClick={() => setPhase('setup')}>
                  Settings
                </button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <History
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        sessions={history}
        groups={{ measure: 'Resting pulse', box: 'After box breathing', relax: 'After 4-7-8 breathing' }}
        unit={() => 'bpm'}
      />
    </>
  )
}

function Wave({ wave }: { wave: number[] }) {
  if (wave.length < 2) return null
  const pts = wave.map((v, i) => `${(i / (wave.length - 1)) * 100},${20 - v * 16}`).join(' ')
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-16 w-full sm:h-20" aria-hidden>
      <polyline points={pts} fill="none" stroke="var(--aura)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

function Measuring(props: {
  stats: Stats | undefined
  beat: number
  elapsed: number
  total: number
  title: string
  result: number | null
  onBreathe: () => void
  onDone: () => void
}) {
  const { stats } = props
  const status = !stats?.face
    ? 'Face the camera'
    : stats.progress < 1
      ? 'Hold still…'
      : stats.bpm === null
        ? 'Still looking for a clear signal. Keep still, face the light.'
        : 'That’s your heart, live.'
  const remaining = Math.max(0, props.total - props.elapsed)
  return (
    <motion.section className="fixed inset-0 z-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute bottom-0 left-0 w-full p-4 sm:p-10">
        <p className="text-lg font-semibold [font-variation-settings:'wdth'_85] [text-shadow:0_2px_20px_rgb(0_0_0/0.6)]">
          {props.title} <span className="font-normal text-text/60">{remaining > 0 ? formatTime(remaining) : ''}</span>
        </p>
        <p
          className="display tabular-nums text-[clamp(6rem,min(36vh,46vw),24rem)] leading-[0.85] [font-variation-settings:'opsz'_96,'wdth'_75] [text-shadow:0_10px_90px_rgb(0_0_0/0.55)]"
          style={{ transform: `scale(${1 + props.beat * 0.09})`, transformOrigin: 'left bottom', color: stats?.bpm ? undefined : 'rgb(238 235 250 / 0.25)' }}
          aria-live="polite"
        >
          {stats?.bpm ?? '––'}
          <span className="ml-2 text-[0.16em] font-semibold tracking-normal text-text/70">bpm</span>
        </p>
        <p className="mt-1 text-base text-text/80" role="status">
          {status}
        </p>
        <div className="mt-3 max-w-[48rem]">
          <Wave wave={stats?.wave ?? []} />
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10" aria-hidden>
            <div className="h-full bg-aura transition-[width] duration-300" style={{ width: `${Math.min(100, Math.round((stats?.quality ?? 0) * 200))}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted">Signal clarity</p>
        </div>
        {!props.result && remaining === 0 && (
          <button className="btn mt-5 h-12 border border-line" onClick={props.onDone}>
            Stop
          </button>
        )}
        {props.result && (
          <div className="mt-5 flex flex-wrap gap-2">
            <button className="btn btn-aura h-12 px-6" onClick={props.onBreathe}>
              Now breathe with me
            </button>
            <button className="btn h-12" onClick={props.onDone}>
              Just the reading
            </button>
          </div>
        )}
      </div>
    </motion.section>
  )
}

function Breathe({ pattern, minutes, bpm, say, onDone }: { pattern: Pattern; minutes: number; bpm: number | null; say: (t: string) => void; onDone: () => void }) {
  const steps = PATTERNS[pattern].steps
  const cycle = steps.reduce((n, [, s]) => n + s, 0)
  const [elapsed, setElapsed] = useState(0)
  const start = useRef(performance.now())
  const lastStep = useRef(-1)

  useEffect(() => {
    const t = setInterval(() => {
      const e = (performance.now() - start.current) / 1000
      setElapsed(e)
      if (e >= minutes * 60) {
        clearInterval(t)
        onDone()
      }
    }, 100)
    return () => clearInterval(t)
  }, [])

  let inCycle = elapsed % cycle
  let index = 0
  while (inCycle >= steps[index][1]) {
    inCycle -= steps[index][1]
    index++
  }
  const [label, seconds] = steps[index]
  const stepId = Math.floor(elapsed / cycle) * steps.length + index
  useEffect(() => {
    if (stepId !== lastStep.current) {
      lastStep.current = stepId
      say(label)
    }
  }, [stepId])

  // The circle grows on the in-breath, holds, shrinks on the out-breath.
  const prev = steps[(index + steps.length - 1) % steps.length][0]
  const scale = label === 'Breathe in' ? 1 : label === 'Breathe out' ? 0.5 : prev === 'Breathe in' ? 1 : 0.5
  return (
    <motion.section className="pointer-events-none fixed inset-0 z-10 grid place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div
        className="grid aspect-square w-[min(70vw,58vh)] place-items-center rounded-full border-2 border-aura/70 bg-aura/10 shadow-[0_0_120px_var(--aura)]"
        style={{ transform: `scale(${scale})`, transition: `transform ${label === 'Hold' ? 0.3 : seconds}s cubic-bezier(.45,0,.55,1)` }}
      />
      <div className="absolute text-center">
        <p className="display text-[clamp(2.6rem,7vw,5rem)] [text-shadow:0_4px_40px_rgb(0_0_0/0.6)]">{label}</p>
        <p className="mt-2 text-2xl tabular-nums text-text/80">{Math.ceil(seconds - inCycle)}</p>
      </div>
      <p className="absolute bottom-6 left-1/2 -translate-x-1/2 text-sm text-text/70 tabular-nums">
        {formatTime(Math.max(0, minutes * 60_000 - elapsed * 1000))} left{bpm ? `, ${bpm} bpm now` : ''}
      </p>
    </motion.section>
  )
}
