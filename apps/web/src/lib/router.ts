import { COACHES, type CoachId } from '@singularity/nodes/coaches'

export type Route =
  | { kind: 'ritual'; slug: string }
  | { kind: 'new' }
  | { kind: 'coach'; coach: CoachId }
  | { kind: 'challenge'; slug: string }

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')
const COACH_IDS: CoachId[] = COACHES.map((c) => c.id)

export function parseRoute(path = location.pathname): Route {
  const rest = path.startsWith(BASE) ? path.slice(BASE.length) : path
  const ritual = /^\/r\/([\w-]+)/.exec(rest)
  if (ritual) return { kind: 'ritual', slug: ritual[1] }
  const coach = /^\/coach\/(\w+)/.exec(rest)
  if (coach && COACH_IDS.includes(coach[1] as CoachId)) return { kind: 'coach', coach: coach[1] as CoachId }
  const challenge = /^\/c\/([\w-]+)/.exec(rest)
  if (challenge) return { kind: 'challenge', slug: challenge[1] }
  if (rest.startsWith('/new')) return { kind: 'new' }
  return { kind: 'ritual', slug: 'particle-mirror' }
}

export function pathOf(route: Route) {
  switch (route.kind) {
    case 'new':
      return `${BASE}/new`
    case 'coach':
      return `${BASE}/coach/${route.coach}`
    case 'challenge':
      return `${BASE}/c/${route.slug}`
    default:
      return `${BASE}/r/${route.slug}`
  }
}

/** Fired on every in-app navigation (popstate covers back/forward). */
export const ROUTE_EVENT = 'singularity:route'

export function navigate(route: Route, replace = false) {
  const url = pathOf(route)
  if (url !== location.pathname) history[replace ? 'replaceState' : 'pushState'](null, '', url)
  window.dispatchEvent(new Event(ROUTE_EVENT))
}

/** Where share links point: the SEO landing (same origin in production). */
export const shareOrigin = () =>
  (import.meta.env.VITE_SHARE_ORIGIN as string | undefined) ?? (import.meta.env.DEV ? `${location.protocol}//${location.hostname}:3000` : location.origin)
