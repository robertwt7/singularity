import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { EXERCISES, EXERCISE_IDS, type Exercise } from '@singularity/core'
import { repCoachGraph, type CoachLook, type RepSnapshot, type Strictness } from '@singularity/nodes'
import { engine } from '../engine/engine'
import { navigate, shareOrigin } from '../lib/router'
import { useStore } from '../store'
import { best, createChallenge, getChallenge, listSessions, postAttempt, rememberName, saveSession, savedName, streak, type Challenge, type Session } from './api'
import { CoachTopBar, Segmented, formatTime } from './CoachLayout'
import { History } from './History'
import { useNodeValue, useSpeech, useVoiceCommand, useWakeLock } from './hooks'
import { getPref, setPref } from '../lib/prefs'

type Phase = 'setup' | 'position' | 'countdown' | 'active' | 'summary'

interface Prefs {
  exercise: Exercise
  strictness: Strictness
  facing: 'user' | 'environment'
  look: CoachLook
  goal: number
}

const PREFS_KEY = 'reps'
const DEFAULT_PREFS: Prefs = { exercise: 'pushup', strictness: 'normal', facing: 'user', look: 'particles', goal: 20 }
const loadPrefs = (): Prefs => ({ ...DEFAULT_PREFS, ...JSON.parse(getPref(PREFS_KEY) ?? '{}') })

const PLACEMENT: Record<Exercise, string> = {
  pushup: 'Turn side-on to the camera, about two metres away. A phone propped on the floor works best.',
  squat: 'Turn side-on and step back until you are in frame from head to feet.',
  jack: 'Face the camera and step back until your hands and feet both fit in frame.',
  plank: 'Turn side-on with the camera at floor height, whole body in frame.',
}
const GOALS: Record<Exercise, number[]> = { pushup: [10, 20, 30, 50], squat: [15, 25, 40, 60], jack: [20, 40, 60, 100], plank: [30, 60, 90, 120] }

const unitOf = (e: string) => (EXERCISES[e as Exercise]?.unit === 'seconds' ? 's' : 'reps')
const isLight = () => matchMedia('(pointer: coarse)').matches

interface Result {
  count: number
  form: number
  halfReps: number
  cues: RepSnapshot['cues']
  durationMs: number
  previousBest: number
}

export function RepCoach({ challengeSlug }: { challengeSlug?: string }) {
  const [prefs, setPrefsState] = useState(loadPrefs)
  const setPrefs = (patch: Partial<Prefs>) => {
    const next = { ...prefs, ...patch }
    setPref(PREFS_KEY, JSON.stringify(next))
    setPrefsState(next)
  }
  const [challenge, setChallenge] = useState<Challenge | null>(null)
  const exercise = (challenge?.exercise as Exercise | undefined) ?? prefs.exercise
  const goal = challenge ? challenge.target + 1 : prefs.goal
  const unit = unitOf(exercise)

  const [phase, setPhase] = useState<Phase>('setup')
  const [history, setHistory] = useState<Session[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [count3, setCount3] = useState(3)
  const [error, setError] = useState<string | null>(null)
  const startAt = useRef(0)
  const started = useStore((s) => s.started)
  const speech = useSpeech()
  const stats = useNodeValue<RepSnapshot>('reps', 'stats', 30)
  const light = useMemo(isLight, [])

  useEffect(() => {
    void listSessions('reps').then(setHistory)
  }, [])

  useEffect(() => {
    if (!challengeSlug) return
    void getChallenge(challengeSlug).then((c) => {
      if (c) setChallenge(c)
      else {
        useStore.getState().toast('That challenge link has expired or never existed. Here is Rep Coach instead.', 'warn')
        navigate({ kind: 'coach', coach: 'reps' }, true)
      }
    })
  }, [challengeSlug])

  // The graph follows the settings; once the camera is on, App applies every change live.
  const graph = useMemo(
    () => repCoachGraph({ exercise, strictness: prefs.strictness, facing: prefs.facing, look: prefs.look, light }),
    [exercise, prefs.strictness, prefs.facing, prefs.look, light],
  )
  useEffect(() => {
    useStore.getState().set({ graph: structuredClone(graph), title: 'Rep Coach', tagline: EXERCISES[exercise].label, slug: null, selected: null })
  }, [graph, exercise])

  const start = async () => {
    setError(null)
    try {
      await engine.services.media.camera({ width: light ? 640 : 1280, height: light ? 480 : 720, facing: prefs.facing })
      useStore.getState().set({ started: true })
      engine.apply(useStore.getState().graph, true)
      setPhase('position')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The camera could not be opened.')
    }
  }

  // Positioning: once the whole body has been in frame for a second, count down.
  const readySince = useRef<number | null>(null)
  useEffect(() => {
    if (phase !== 'position') return
    if (!stats?.ready) {
      readySince.current = null
      return
    }
    readySince.current ??= performance.now()
    if (performance.now() - readySince.current > 1000) setPhase('countdown')
  }, [phase, stats])

  useEffect(() => {
    if (phase !== 'countdown') return
    let n = 3
    setCount3(n)
    speech.say('Three')
    const words = ['Go', 'One', 'Two']
    const timer = setInterval(() => {
      n--
      if (n > 0) {
        setCount3(n)
        speech.say(words[n])
        return
      }
      clearInterval(timer)
      void engine.action('reps', 'reset')
      startAt.current = performance.now()
      speech.say('Go')
      setPhase('active')
    }, 1000)
    return () => clearInterval(timer)
  }, [phase])

  // Spoken coaching: every rep, milestones and form cues.
  const spoken = useRef({ count: 0, cue: '' })
  useEffect(() => {
    if (phase !== 'active' || !stats) return
    const prev = spoken.current.count
    if (stats.count !== prev) {
      spoken.current.count = stats.count
      if (stats.count > prev) {
        if (unit === 's') {
          if (stats.count % 10 === 0) speech.say(stats.count === goal ? 'Goal! Hold it.' : `${stats.count} seconds`)
        } else if (stats.count === goal) speech.say(`${stats.count}. Goal!`)
        else if (goal > 4 && stats.count === goal - 1) speech.say(`${stats.count}. Last one!`)
        else if (stats.count === Math.floor(goal / 2) && goal >= 10) speech.say(`${stats.count}. Halfway.`)
        else speech.say(String(stats.count))
      }
    }
    const cue = stats.cue?.text ?? ''
    if (cue && cue !== spoken.current.cue) speech.say(cue, 4000)
    spoken.current.cue = cue
  }, [phase, stats])

  const finish = () => {
    if (phase !== 'active') return setPhase('setup')
    const s = engine.value<RepSnapshot>('reps', 'stats')
    const durationMs = performance.now() - startAt.current
    const r: Result = {
      count: s?.count ?? 0,
      form: s?.avgForm ?? 0,
      halfReps: s?.halfReps ?? 0,
      cues: s?.cues ?? {},
      durationMs,
      previousBest: best(history, exercise),
    }
    setResult(r)
    setPhase('summary')
    spoken.current = { count: 0, cue: '' }
    if (r.count > 0) {
      speech.say(r.count > r.previousBest && r.previousBest > 0 ? `${r.count}. New personal best!` : `${r.count} ${unit === 's' ? 'seconds' : 'reps'}. Nice work.`)
      void saveSession({
        kind: 'reps',
        detail: exercise,
        value: r.count,
        score: r.form || null,
        durationMs: Math.round(durationMs),
        data: { halfReps: r.halfReps, cues: r.cues, strictness: prefs.strictness, goal, challenge: challenge?.slug ?? null },
      }).then(() => listSessions('reps').then(setHistory))
    }
  }

  useVoiceCommand(['stop', 'done', 'finish'], finish, phase === 'active')
  useWakeLock(phase === 'position' || phase === 'countdown' || phase === 'active')

  const days = streak(history)
  const personalBest = best(history, exercise)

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
          <Setup
            key="setup"
            prefs={prefs}
            setPrefs={setPrefs}
            challenge={challenge}
            exercise={exercise}
            goal={goal}
            personalBest={personalBest}
            days={days}
            started={started}
            error={error}
            onStart={() => (started ? setPhase('position') : void start())}
          />
        )}
        {phase === 'position' && <Positioning key="position" exercise={exercise} ready={!!stats?.ready} onCancel={() => setPhase('setup')} />}
        {phase === 'countdown' && (
          <motion.div key="countdown" className="pointer-events-none fixed inset-0 z-10 grid place-items-center" exit={{ opacity: 0 }}>
            <motion.span
              key={count3}
              className="display text-[clamp(10rem,40vh,26rem)] [font-variation-settings:'opsz'_96,'wdth'_75] [text-shadow:0_8px_80px_rgb(0_0_0/0.6)]"
              initial={{ scale: 1.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            >
              {count3}
            </motion.span>
          </motion.div>
        )}
        {phase === 'active' && <Active key="active" stats={stats} exercise={exercise} goal={goal} startAt={startAt.current} onStop={finish} />}
        {phase === 'summary' && result && (
          <Summary
            key="summary"
            result={result}
            exercise={exercise}
            challenge={challenge}
            onChallengeUpdate={setChallenge}
            onAgain={() => setPhase('position')}
            onChange={() => setPhase('setup')}
          />
        )}
      </AnimatePresence>

      <History open={historyOpen} onClose={() => setHistoryOpen(false)} sessions={history} groups={Object.fromEntries(EXERCISE_IDS.map((e) => [e, EXERCISES[e].label]))} unit={unitOf} />
    </>
  )
}

function Setup(props: {
  prefs: Prefs
  setPrefs: (p: Partial<Prefs>) => void
  challenge: Challenge | null
  exercise: Exercise
  goal: number
  personalBest: number
  days: number
  started: boolean
  error: string | null
  onStart: () => void
}) {
  const { prefs, setPrefs, challenge, exercise, goal } = props
  const unit = unitOf(exercise)
  return (
    <motion.section
      className="fixed inset-x-0 bottom-0 z-10 max-h-[100dvh] overflow-y-auto p-4 pt-20 sm:p-10"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20, filter: 'blur(8px)' }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="max-w-[46rem]">
        {challenge ? (
          <>
            <p className="text-lg text-text/80">{challenge.name} challenged you.</p>
            <h1 className="display mt-2 text-[clamp(2.8rem,9vw,6.5rem)]">
              Beat {challenge.target} {EXERCISES[exercise].label.toLowerCase()}.
            </h1>
          </>
        ) : (
          <>
            <h1 className="display text-[clamp(2.8rem,9vw,6.5rem)]">Rep Coach</h1>
            <p className="mt-3 text-lg text-text/80 [font-variation-settings:'wdth'_90]">Your camera counts every rep, checks your form and calls it out loud.</p>
            <div className="mt-7 flex flex-col gap-0.5" role="radiogroup" aria-label="Exercise">
              {EXERCISE_IDS.map((e) => (
                <button
                  key={e}
                  role="radio"
                  aria-checked={e === exercise}
                  onClick={() => setPrefs({ exercise: e, goal: GOALS[e][1] })}
                  className={`w-fit text-left text-[clamp(1.6rem,4.6vw,2.6rem)] font-bold leading-[1.15] tracking-tight transition-colors [font-variation-settings:'wdth'_80] ${e === exercise ? 'text-text' : 'text-text/30 hover:text-text/60'}`}
                >
                  {EXERCISES[e].label}
                </button>
              ))}
            </div>
          </>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          {!challenge && (
            <Segmented
              label="Goal"
              value={String(goal)}
              options={GOALS[exercise].map((g) => ({ value: String(g), label: unit === 's' ? `${g}s` : String(g) }))}
              onChange={(v) => setPrefs({ goal: Number(v) })}
            />
          )}
          {(exercise === 'pushup' || exercise === 'squat') && (
            <Segmented
              label="Depth"
              value={prefs.strictness}
              options={[
                { value: 'easy', label: 'Easy' },
                { value: 'normal', label: 'Normal' },
                { value: 'strict', label: 'Strict' },
              ]}
              onChange={(v) => setPrefs({ strictness: v })}
            />
          )}
          <Segmented
            label="Camera"
            value={prefs.facing}
            options={[
              { value: 'user', label: 'Front' },
              { value: 'environment', label: 'Back' },
            ]}
            onChange={(v) => setPrefs({ facing: v })}
          />
          <Segmented
            label="Look"
            value={prefs.look}
            options={[
              { value: 'particles', label: 'Particles' },
              { value: 'mirror', label: 'Camera' },
            ]}
            onChange={(v) => setPrefs({ look: v })}
          />
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
          <button className="btn btn-aura h-13 px-7 text-base" onClick={props.onStart}>
            {props.started ? 'Start' : 'Turn on camera and start'}
          </button>
          <p className="text-sm text-muted">
            {props.personalBest > 0 ? `Your best: ${props.personalBest} ${unit === 's' ? 'seconds' : 'reps'}.` : 'No record yet.'}
            {props.days > 1 && ` ${props.days}-day streak.`}
          </p>
        </div>
        {props.error && (
          <p className="mt-4 text-sm text-cat-fx" role="alert">
            {props.error}
          </p>
        )}
        <p className="mt-5 max-w-[34rem] text-sm text-muted">Counting runs on this device. No video leaves your browser.</p>
      </div>
    </motion.section>
  )
}

function Positioning({ exercise, ready, onCancel }: { exercise: Exercise; ready: boolean; onCancel: () => void }) {
  return (
    <motion.section
      className="fixed inset-x-0 bottom-0 z-10 p-4 sm:p-10"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, filter: 'blur(8px)' }}
    >
      <div className="glass max-w-[34rem] rounded-[var(--radius-panel)] p-5 sm:p-6">
        <p className="flex items-center gap-2.5 text-sm font-semibold">
          <span className={`inline-block size-2.5 rounded-full transition-colors ${ready ? 'bg-cat-transform shadow-[0_0_12px_var(--color-cat-transform)]' : 'animate-pulse bg-cat-fx'}`} />
          {ready ? 'Got you. Hold still…' : 'Looking for your whole body'}
        </p>
        <p className="mt-3 text-xl leading-snug">{PLACEMENT[exercise]}</p>
        <button className="btn -ml-3 mt-3 text-muted" onClick={onCancel}>
          Back to settings
        </button>
      </div>
    </motion.section>
  )
}

function Active({ stats, exercise, goal, startAt, onStop }: { stats: RepSnapshot | undefined; exercise: Exercise; goal: number; startAt: number; onStop: () => void }) {
  const count = stats?.count ?? 0
  const unit = unitOf(exercise)
  const reached = count >= goal
  return (
    <motion.section className="pointer-events-none fixed inset-0 z-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      {/* Depth meter: fills as you go down. */}
      <div className="absolute right-4 top-1/2 h-[44vh] w-2 -translate-y-1/2 overflow-hidden rounded-full bg-white/10 sm:right-8" aria-hidden>
        <div className="absolute inset-x-0 top-0 rounded-full bg-aura transition-[height] duration-75" style={{ height: `${(stats?.phase ?? 0) * 100}%` }} />
      </div>

      <AnimatePresence>
        {stats?.cue && (
          <motion.p
            key={stats.cue.id}
            role="status"
            className="absolute inset-x-0 top-20 mx-auto w-fit rounded-full bg-cat-fx px-6 py-3 text-xl font-bold text-ink shadow-[0_10px_40px_rgb(0_0_0/0.4)] sm:top-24 sm:text-2xl"
            initial={{ opacity: 0, y: -12, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
          >
            {stats.cue.text}
          </motion.p>
        )}
      </AnimatePresence>

      <div className="absolute bottom-0 left-0 p-4 sm:p-10">
        <p className="text-lg font-semibold text-text/85 [font-variation-settings:'wdth'_85] [text-shadow:0_2px_20px_rgb(0_0_0/0.6)]">
          {EXERCISES[exercise].label}
          <span className="text-text/50">
            {' '}
            {reached ? 'goal reached, keep going' : `goal ${goal}${unit === 's' ? 's' : ''}`}
          </span>
        </p>
        <motion.p
          key={count}
          aria-live="polite"
          className="display tabular-nums text-[clamp(6rem,min(42vh,48vw),30rem)] leading-[0.82] [font-variation-settings:'opsz'_96,'wdth'_75] [text-shadow:0_10px_90px_rgb(0_0_0/0.55)]"
          style={{ color: reached ? 'var(--aura)' : undefined }}
          initial={{ scale: 1.12 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 18 }}
        >
          {count}
        </motion.p>
        <p className="mt-2 text-sm text-text/60 tabular-nums">
          <Clock startAt={startAt} />
          {stats && stats.form > 0 && unit !== 's' && `, last rep form ${stats.form}`}
        </p>
      </div>

      <div className="pointer-events-auto absolute bottom-4 right-4 flex flex-col items-end gap-2 sm:bottom-10 sm:right-14">
        <button className="btn btn-aura h-14 px-8 text-lg" onClick={onStop}>
          Finish
        </button>
        <span className="text-xs text-text/50">or say “stop”</span>
      </div>
    </motion.section>
  )
}

function Clock({ startAt }: { startAt: number }) {
  const [now, setNow] = useState(performance.now())
  useEffect(() => {
    const t = setInterval(() => setNow(performance.now()), 500)
    return () => clearInterval(t)
  }, [])
  return <>{formatTime(now - startAt)}</>
}

function Summary({
  result,
  exercise,
  challenge,
  onChallengeUpdate,
  onAgain,
  onChange,
}: {
  result: Result
  exercise: Exercise
  challenge: Challenge | null
  onChallengeUpdate: (c: Challenge) => void
  onAgain: () => void
  onChange: () => void
}) {
  const unit = unitOf(exercise)
  const unitWord = unit === 's' ? 'seconds' : EXERCISES[exercise].label.toLowerCase()
  const isBest = result.count > result.previousBest && result.previousBest > 0
  const [name, setName] = useState(savedName)
  const [posting, setPosting] = useState(false)
  const [posted, setPosted] = useState(false)
  const toast = useStore((s) => s.toast)
  const beat = challenge ? result.count > challenge.target : false
  const cueList = Object.entries(result.cues).filter(([id]) => id !== 'frame')

  const sendChallenge = async () => {
    if (!name.trim()) return
    setPosting(true)
    rememberName(name)
    const slug = await createChallenge({ exercise, target: result.count, name: name.trim() })
    setPosting(false)
    if (!slug) return toast('Could not create the challenge. Is the server running?', 'warn')
    const url = `${shareOrigin()}/c/${slug}`
    try {
      await navigator.clipboard.writeText(url)
      toast(`Challenge link copied: ${url}`)
    } catch {
      toast(`Send this link: ${url}`)
    }
  }

  const sendAttempt = async () => {
    if (!challenge || !name.trim()) return
    setPosting(true)
    rememberName(name)
    await postAttempt(challenge.slug, { name: name.trim(), count: result.count, formScore: result.form || null })
    const fresh = await getChallenge(challenge.slug)
    if (fresh) onChallengeUpdate(fresh)
    setPosting(false)
    setPosted(true)
  }

  return (
    <motion.section
      className="fixed inset-x-0 bottom-0 z-10 max-h-[100dvh] overflow-y-auto p-4 pt-20 sm:p-10"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, filter: 'blur(8px)' }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="glass max-w-[40rem] rounded-[var(--radius-panel)] p-6 sm:p-8">
        <p className="text-lg text-text/80">{challenge ? (beat ? `You beat ${challenge.name}.` : `${challenge.name} did ${challenge.target}.`) : isBest ? 'New personal best.' : 'Set done.'}</p>
        <p className="display mt-1 text-[clamp(4rem,14vw,8rem)] tabular-nums [font-variation-settings:'opsz'_96,'wdth'_78]" style={{ color: isBest || beat ? 'var(--aura)' : undefined }}>
          {result.count} <span className="text-[0.3em] font-semibold tracking-normal text-text/70">{unitWord}</span>
        </p>
        <dl className="mt-4 grid grid-cols-3 gap-4 text-sm">
          <div>
            <dt className="text-muted">Time</dt>
            <dd className="text-xl font-semibold tabular-nums">{formatTime(result.durationMs)}</dd>
          </div>
          <div>
            <dt className="text-muted">Form</dt>
            <dd className="text-xl font-semibold tabular-nums">{result.form || '–'}</dd>
          </div>
          <div>
            <dt className="text-muted">{unit === 's' ? 'Best before' : 'Not counted'}</dt>
            <dd className="text-xl font-semibold tabular-nums">{unit === 's' ? result.previousBest || '–' : result.halfReps}</dd>
          </div>
        </dl>
        {cueList.length > 0 && (
          <p className="mt-4 text-sm text-text/80">
            Watch for:{' '}
            {cueList
              .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
              .map(([id, n]) => `${CUE_TEXT[id] ?? id} (${n}×)`)
              .join(', ')}
          </p>
        )}

        {challenge ? (
          <div className="mt-6">
            {!posted && (
              <div className="flex flex-wrap gap-2">
                <input className="field h-11 max-w-[14rem]" placeholder="Your name" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} aria-label="Your name" />
                <button className="btn btn-aura h-11" disabled={!name.trim() || posting} onClick={sendAttempt}>
                  {posting ? 'Posting…' : 'Post my score'}
                </button>
              </div>
            )}
            <ol className="mt-4 space-y-1">
              {challenge.attempts.slice(0, 8).map((a, i) => (
                <li key={`${a.name}-${a.createdAt}`} className="flex justify-between text-sm">
                  <span>
                    <span className="mr-2 inline-block w-5 text-muted tabular-nums">{i + 1}</span>
                    {a.name}
                  </span>
                  <span className={`tabular-nums ${a.beat ? 'text-aura' : 'text-muted'}`}>{a.count}</span>
                </li>
              ))}
            </ol>
          </div>
        ) : (
          result.count > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              <input className="field h-11 max-w-[14rem]" placeholder="Your name" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} aria-label="Your name" />
              <button className="btn h-11 border border-line" disabled={!name.trim() || posting} onClick={sendChallenge}>
                {posting ? 'Creating…' : 'Challenge a friend'}
              </button>
            </div>
          )
        )}

        <div className="mt-6 flex flex-wrap gap-2">
          <button className="btn btn-aura h-11 px-6" onClick={onAgain}>
            Go again
          </button>
          <button className="btn h-11" onClick={onChange}>
            {challenge ? 'Settings' : 'Change exercise'}
          </button>
          {challenge && (
            <button className="btn h-11" onClick={() => navigate({ kind: 'coach', coach: 'reps' })}>
              Train on your own
            </button>
          )}
        </div>
      </div>
    </motion.section>
  )
}

const CUE_TEXT: Record<string, string> = {
  lower: 'going lower',
  sag: 'sagging hips',
  pike: 'hips too high',
  deeper: 'squatting deeper',
  chest: 'keeping your chest up',
  arms: 'arms all the way up',
}
