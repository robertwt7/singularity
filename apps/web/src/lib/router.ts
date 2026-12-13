export type Route = { kind: 'ritual'; slug: string } | { kind: 'new' }

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

export function parseRoute(path = location.pathname): Route {
  const rest = path.startsWith(BASE) ? path.slice(BASE.length) : path
  const m = /^\/r\/([\w-]+)/.exec(rest)
  if (m) return { kind: 'ritual', slug: m[1] }
  if (rest.startsWith('/new')) return { kind: 'new' }
  return { kind: 'ritual', slug: 'particle-mirror' }
}

export function navigate(route: Route, replace = false) {
  const url = route.kind === 'new' ? `${BASE}/new` : `${BASE}/r/${route.slug}`
  if (url !== location.pathname) history[replace ? 'replaceState' : 'pushState'](null, '', url)
}

/** Where share links point: the SEO landing (same origin in production). */
export const shareOrigin = () =>
  (import.meta.env.VITE_SHARE_ORIGIN as string | undefined) ?? (import.meta.env.DEV ? `${location.protocol}//${location.hostname}:3000` : location.origin)
