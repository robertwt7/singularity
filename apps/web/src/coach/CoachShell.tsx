import { lazy, Suspense } from 'react'
import type { Route } from '../lib/router'

// Each coach is its own chunk: someone opening a Pulse link never downloads the Rep Coach.
const named = <K extends string>(load: () => Promise<Record<K, React.ComponentType<any>>>, name: K) => lazy(() => load().then((m) => ({ default: m[name] })))
const RepCoach = named(() => import('./RepCoach'), 'RepCoach')
const SpeakCoach = named(() => import('./SpeakCoach'), 'SpeakCoach')
const PulseCoach = named(() => import('./PulseCoach'), 'PulseCoach')
const DeskCoach = named(() => import('./DeskCoach'), 'DeskCoach')
const TranslateCoach = named(() => import('./TranslateCoach'), 'TranslateCoach')
const HandsCoach = named(() => import('./HandsCoach'), 'HandsCoach')
const StudyCoach = named(() => import('./StudyCoach'), 'StudyCoach')

/** Renders the coach screen for a coach or challenge route. */
export function CoachShell({ route }: { route: Extract<Route, { kind: 'coach' | 'challenge' | 'pack' }> }) {
  return <Suspense fallback={<CoachLoading />}>{screen(route)}</Suspense>
}

function screen(route: Extract<Route, { kind: 'coach' | 'challenge' | 'pack' }>) {
  if (route.kind === 'challenge') return <RepCoach key={route.slug} challengeSlug={route.slug} />
  if (route.kind === 'pack') return <StudyCoach key={route.slug} packSlug={route.slug} />
  switch (route.coach) {
    case 'reps':
      return <RepCoach key="reps" />
    case 'speak':
      return <SpeakCoach key="speak" />
    case 'pulse':
      return <PulseCoach key="pulse" />
    case 'desk':
      return <DeskCoach key="desk" />
    case 'translate':
      return <TranslateCoach key="translate" />
    case 'hands':
      return <HandsCoach key="hands" />
    case 'study':
      return <StudyCoach key="study" />
  }
}

function CoachLoading() {
  return <p className="fixed inset-x-0 bottom-10 z-10 text-center text-sm text-muted">Loading…</p>
}
