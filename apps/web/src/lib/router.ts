import { COACHES, type CoachId } from '@singularity/nodes/coaches'

export type Route =
  | { kind: 'ritual'; slug: string }
  | { kind: 'new' }
  | { kind: 'coach'; coach: CoachId }
  | { kind: 'challenge'; slug: string }
  | { kind: 'pack'; slug: string }
  | { kind: 'account'; view: AccountView; next?: string }

export type AccountView = 'signin' | 'signup' | 'reset' | 'profile'

const ACCOUNT_PATHS: Record<AccountView, string> = { signin: '/signin', signup: '/signup', reset: '/reset-password', profile: '/account' }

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
  const pack = /^\/s\/([\w-]+)/.exec(rest)
  if (pack) return { kind: 'pack', slug: pack[1] }
  if (rest.startsWith('/new')) return { kind: 'new' }
  const account = (Object.entries(ACCOUNT_PATHS) as [AccountView, string][]).find(([, p]) => rest === p || rest.startsWith(`${p}/`))
  if (account) {
    const next = safeNext(new URLSearchParams(location.search).get('next'))
    return { kind: 'account', view: account[0], ...(next ? { next } : {}) }
  }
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
    case 'pack':
      return `${BASE}/s/${route.slug}`
    case 'account':
      return `${BASE}${ACCOUNT_PATHS[route.view]}${route.next ? `?next=${encodeURIComponent(route.next)}` : ''}`
    default:
      return `${BASE}/r/${route.slug}`
  }
}

/** Fired on every in-app navigation (popstate covers back/forward). */
export const ROUTE_EVENT = 'singularity:route'

export function navigate(route: Route, replace = false) {
  const url = pathOf(route)
  if (url !== location.pathname + location.search) go(url, replace)
  window.dispatchEvent(new Event(ROUTE_EVENT))
}

/** Only in-app paths are followed after sign-in, never another site. */
export function safeNext(next: string | null | undefined): string | undefined {
  if (!next || !next.startsWith(`${BASE}/`) || next.startsWith('//') || next.includes('\\')) return undefined
  return next
}

/** Goes to an in-app path (from `next`) without a page load. */
export function navigatePath(path: string, replace = false) {
  go(path, replace)
  window.dispatchEvent(new Event(ROUTE_EVENT))
}

/** History entries remember how deep into the app they are, so "back" never leaves the app by accident. */
const depth = () => (history.state as { depth?: number } | null)?.depth ?? 0

function go(url: string, replace: boolean) {
  if (replace) history.replaceState({ depth: depth() }, '', url)
  else history.pushState({ depth: depth() + 1 }, '', url)
}

/** True when the previous history entry is a screen of this app. */
export const canGoBack = () => depth() > 0

/** Where share links point: the SEO landing (same origin in production). */
export const shareOrigin = () =>
  (import.meta.env.VITE_SHARE_ORIGIN as string | undefined) ?? (import.meta.env.DEV ? `${location.protocol}//${location.hostname}:3000` : location.origin)
