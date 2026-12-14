import type { Context, MiddlewareHandler } from 'hono'
import type { Auth, AuthUser } from './auth'

/**
 * Who is calling. Every visitor has a browser id (`x-client-id`); a signed-in visitor also has a
 * user. Rows that belong to a person are keyed on the user when there is one, else on the browser.
 */

export type { AuthUser }

/** The browser's random id, sent on every request by the app. */
export const clientOf = (c: Context) => {
  const id = c.req.header('x-client-id')
  return id && id.length <= 64 ? id : null
}

/** The signed-in user, or null. Set by `sessionMiddleware`. */
export const userOf = (c: Context): AuthUser | null => (c.var as { user?: AuthUser | null }).user ?? null

/**
 * The key for "one per person": the user when signed in, else the browser. Used to dedupe quiz
 * attempts and reports, and for per-caller rate limits, so one person on two devices counts once.
 */
export const actorOf = (c: Context) => {
  const user = userOf(c)
  return user ? `u:${user.id}` : clientOf(c)
}

/** The signed-in user, or a 401 response to return. */
export function requireUser(c: Context): AuthUser | Response {
  return userOf(c) ?? c.json({ error: 'Sign in first.', code: 'signed-out' }, 401)
}

/** Looks up the session once per request; skips the lookup when no session cookie came. */
export function sessionMiddleware(auth: Auth): MiddlewareHandler {
  return async (c, next) => {
    if (c.req.path.startsWith('/api/auth/')) return next()
    const cookie = c.req.header('cookie') ?? ''
    const session = cookie.includes('session_token') ? await auth.api.getSession({ headers: c.req.raw.headers }).catch(() => null) : null
    c.set('user' as never, (session?.user ?? null) as never)
    return next()
  }
}

/**
 * A second line of defence for cookie-authenticated writes (cookies are already SameSite=Lax):
 * a write whose Origin is present and not ours is refused.
 */
export function originGuard(trusted: readonly string[]): MiddlewareHandler {
  const ok = new Set(trusted)
  return async (c, next) => {
    if (c.req.method === 'GET' || c.req.method === 'HEAD' || c.req.method === 'OPTIONS') return next()
    const origin = c.req.header('origin')
    if (origin && !ok.has(origin)) return c.json({ error: 'Cross-site request refused.', code: 'bad-origin' }, 403)
    return next()
  }
}
