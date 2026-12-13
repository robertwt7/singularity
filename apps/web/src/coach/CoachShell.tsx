import type { Route } from '../lib/router'
import { RepCoach } from './RepCoach'
import { SpeakCoach } from './SpeakCoach'
import { PulseCoach } from './PulseCoach'

/** Renders the coach screen for a coach or challenge route. */
export function CoachShell({ route }: { route: Extract<Route, { kind: 'coach' | 'challenge' }> }) {
  if (route.kind === 'challenge') return <RepCoach key={route.slug} challengeSlug={route.slug} />
  switch (route.coach) {
    case 'reps':
      return <RepCoach key="reps" />
    case 'speak':
      return <SpeakCoach key="speak" />
    case 'pulse':
      return <PulseCoach key="pulse" />
  }
}
