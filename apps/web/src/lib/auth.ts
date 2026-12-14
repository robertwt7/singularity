import { createAuthClient } from 'better-auth/react'
import { useStore, type AccountUser } from '../store'

/**
 * Optional accounts. The session is a same-origin cookie (the Vite and Next dev servers proxy
 * /api, and production is one origin), so `engine.services.api.fetch` carries it with no change.
 */
export const authClient = createAuthClient({
  baseURL: (import.meta.env.VITE_API_URL as string | undefined) || location.origin,
  basePath: '/api/auth',
})

export const { useSession } = authClient

/** The signed-in person, for code outside React. */
export const signedInUser = (): AccountUser | null => useStore.getState().user

/** Calls `cb` whenever the signed-in person changes (sign in, sign out, switch). */
export function onUserChange(cb: (user: AccountUser | null, prev: AccountUser | null) => void) {
  return useStore.subscribe((s, p) => {
    if (s.user?.id !== p.user?.id) cb(s.user, p.user)
  })
}

/** Absolute app URL for auth redirects: the API may sit on another port in dev, so relative paths would land there. */
export const appUrl = (path: string) => new URL(path, location.origin).toString()

/** Treat the session as gone: the server answered 401 to a signed-in request. */
export function sessionLost() {
  if (!useStore.getState().user) return
  useStore.getState().set({ user: null })
  useStore.getState().toast('You were signed out. Sign in again to reach your account.', 'warn')
  void authClient.getSession({ query: { disableCookieCache: true } }).catch(() => {})
}

/** Better Auth errors are `{ message, code, status }`; turn them into a sentence for the screen. */
export function authError(err: { message?: string; code?: string; status?: number } | null | undefined, fallback = 'Something went wrong. Try again.') {
  if (!err) return fallback
  switch (err.code) {
    case 'INVALID_EMAIL_OR_PASSWORD':
      return 'That email and password don’t match.'
    case 'USER_ALREADY_EXISTS':
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return 'There’s already an account with that email. Sign in instead.'
    case 'PASSWORD_TOO_SHORT':
      return 'Use at least 10 characters.'
    case 'PASSWORD_TOO_LONG':
      return 'That password is too long.'
    case 'INVALID_EMAIL':
      return 'That doesn’t look like an email address.'
    case 'INVALID_PASSWORD':
      return 'That password isn’t right.'
    case 'INVALID_TOKEN':
      return 'That link has expired or was already used.'
    case 'SESSION_EXPIRED':
      return 'For safety, sign in again first.'
  }
  if (err.status === 429) return 'Too many tries. Wait a minute and try again.'
  return err.message || fallback
}
