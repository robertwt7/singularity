import { createApp, type AppDeps } from '../src/app'
import { loadConfig } from '../src/config'
import { openDb } from '../src/db'
import { captureMailer } from '../src/mail'

/** Test helpers for accounts: an app on an in-memory DB, a capturing mailer and per-browser cookie jars. */

export const ORIGIN = 'http://localhost:8787'

export function setupAccounts(env: Record<string, string> = {}, deps: Partial<AppDeps> = {}) {
  const config = loadConfig({ DATABASE_PATH: ':memory:', BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-0123', ...env } as NodeJS.ProcessEnv)
  const db = openDb(':memory:')
  const mailer = captureMailer()
  const { app } = createApp({ config, db, mailer, ...deps })
  return { app, db, mailer, config }
}

type App = ReturnType<typeof setupAccounts>['app']

let ipSeq = 0

/** One browser: its client id, its own IP (so auth rate limits never couple tests) and its cookies. */
export function browser(app: App, clientId = `client-${Math.random().toString(36).slice(2)}`) {
  const cookies = new Map<string, string>()
  const ip = `10.1.${Math.floor(++ipSeq / 250)}.${ipSeq % 250}`
  const store = (res: Response) => {
    for (const line of res.headers.getSetCookie()) {
      const [pair, ...attrs] = line.split(';')
      const i = pair.indexOf('=')
      const name = pair.slice(0, i).trim()
      const value = pair.slice(i + 1).trim()
      const expired = attrs.some((a) => /max-age=0\b/i.test(a.trim())) || value === ''
      if (expired) cookies.delete(name)
      else cookies.set(name, value)
    }
  }
  const request = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const h: Record<string, string> = { 'x-client-id': clientId, 'x-forwarded-for': ip, origin: ORIGIN, ...headers }
    if (cookies.size) h.cookie = [...cookies].map(([k, v]) => `${k}=${v}`).join('; ')
    if (body !== undefined && !(body instanceof FormData)) h['content-type'] ??= 'application/json'
    const payload = body === undefined ? {} : { body: typeof body === 'string' || body instanceof FormData ? body : JSON.stringify(body) }
    const res = await app.request(path, { method, headers: h, ...payload })
    store(res)
    return res
  }
  return {
    clientId,
    cookies,
    request,
    get: (path: string, headers?: Record<string, string>) => request('GET', path, undefined, headers),
    post: (path: string, body?: unknown, headers?: Record<string, string>) => request('POST', path, body ?? {}, headers),
    put: (path: string, body?: unknown, headers?: Record<string, string>) => request('PUT', path, body ?? {}, headers),
    del: (path: string, body?: unknown, headers?: Record<string, string>) => request('DELETE', path, body, headers),
    async signUp(email: string, password = 'correct horse battery', name = 'Ada') {
      const res = await request('POST', '/api/auth/sign-up/email', { email, password, name })
      if (res.status !== 200) throw new Error(`sign-up failed ${res.status}: ${await res.text()}`)
      return (await res.json()) as { user: { id: string } }
    },
    async signIn(email: string, password = 'correct horse battery') {
      return request('POST', '/api/auth/sign-in/email', { email, password })
    },
  }
}
