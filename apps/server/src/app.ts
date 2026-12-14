import { Hono, type Context } from 'hono'
import { cors } from 'hono/cors'
import { proxy } from 'hono/proxy'
import { createNodeWebSocket } from '@hono/node-ws'
import type { WSContext } from 'hono/ws'
import { serveStatic } from '@hono/node-server/serve-static'
import { getConnInfo } from '@hono/node-server/conninfo'
import { and, eq, or } from 'drizzle-orm'
import { customAlphabet } from 'nanoid'
import { join } from 'node:path'
import { CONSENT_LINE } from '@singularity/core'
import { BUILTIN_RITUALS } from '@singularity/nodes/rituals'
import { SAMPLE_PACKS } from '@singularity/nodes/study'
import { randomBytes } from 'node:crypto'
import { loadAuthSecret, type Config } from './config'
import { voices, type Db } from './db'
import { createAuth, type Auth } from './auth'
import { mailerFrom, type Mailer } from './mail'
import { clientOf, originGuard, sessionMiddleware, userOf } from './identity'
import { meRoutes } from './routes/me'
import { RateLimiter } from './ratelimit'
import { credsFromHeaders, pickBackend, resolveAccess, type Access, type Credentials } from './access'
import { GpuHealth, localProvider } from './providers/local'
import { falProvider } from './providers/fal'
import { ProviderError, type Provider } from './providers/types'
import { ritualRoutes, seedRituals } from './routes/rituals'
import { challengeRoutes, sessionRoutes } from './routes/coach'
import { llmRoutes } from './routes/llm'
import { packRoutes, prunePackAttempts, seedPacks } from './routes/packs'
import { studyRoutes } from './routes/study'
import { anthropicStudyLlm, type StudyLlm } from './study/llm'

const voiceId = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 16)

export interface AppDeps {
  config: Config
  db: Db
  /** Override provider construction in tests. */
  providerFor?: (backend: 'local' | 'fal', access: Access) => Provider
  /** Override the Study Packs model in tests. */
  studyLlm?: StudyLlm
  /** Capture account email (reset links) in tests. */
  mailer?: Mailer
  auth?: Auth
}

export function createApp({ config, db, providerFor, studyLlm, mailer = mailerFrom(config), auth: authIn }: AppDeps) {
  const app = new Hono()
  // An in-memory database is a test or a throwaway: its sessions need not outlive the process.
  const secret = config.authSecret ?? (config.databasePath === ':memory:' ? randomBytes(32).toString('base64') : loadAuthSecret(config.dataDir))
  const auth = authIn ?? createAuth({ db, config, mailer, secret })
  const { injectWebSocket, upgradeWebSocket } = createNodeWebSocket({ app })
  const limiter = new RateLimiter()
  const gpu = new GpuHealth(config.gpuUrl)
  void gpu.refresh()
  seedRituals(db, BUILTIN_RITUALS)
  seedPacks(db, SAMPLE_PACKS)
  prunePackAttempts(db)
  setInterval(() => prunePackAttempts(db), 3600_000).unref()
  const study = studyLlm ?? anthropicStudyLlm(config.studyModel)

  const ipOf = (c: Context) => {
    const fwd = c.req.header('x-forwarded-for')
    if (fwd) return fwd.split(',')[0].trim()
    try {
      return getConnInfo(c).remote.address ?? 'local'
    } catch {
      return 'local'
    }
  }
  const accessOf = (creds: Credentials) => resolveAccess(config, creds, gpu)
  const accessFor = (c: Context) => accessOf(credsFromHeaders((n) => c.req.header(n)))
  const build =
    providerFor ??
    ((backend: 'local' | 'fal', access: Access): Provider => (backend === 'local' ? localProvider(config.gpuUrl!) : falProvider(access.falKey!)))

  const providerOr = (kind: 'image' | 'voice' | 'stt', access: Access) => {
    const choice = kind === 'image' ? config.imageProvider : kind === 'voice' ? config.voiceProvider : config.sttProvider
    const backend = pickBackend(choice, access)
    return backend ? build(backend, access) : null
  }

  const fail = (c: Context, err: unknown) => {
    const status = err instanceof ProviderError ? err.status : 500
    console.error('[provider]', err)
    return c.json({ error: err instanceof Error ? err.message : 'Provider failed' }, status as 500)
  }
  const needsKey = (c: Context, what: string) =>
    c.json({ error: `No ${what} provider available. Start the GPU sidecar or add a fal key in Settings.`, code: 'needs-key' }, 402)

  app.use('/api/*', cors({ origin: (o) => o, allowHeaders: ['content-type', 'x-owner-token', 'x-fal-key', 'x-anthropic-key', 'x-client-id'] }))

  // ── Accounts ────────────────────────────────────────────────────────────────
  app.on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(c.req.raw))
  app.use('/api/*', sessionMiddleware(auth))
  app.use('/api/me/*', originGuard(config.trustedOrigins))
  app.route('/api/me', meRoutes({ db, limiter }))
  // A cookie cached for a few minutes can outlive its account (deleted on another device). Writing
  // a row for a user that no longer exists trips a foreign key: that caller is signed out.
  app.onError((err, c) => {
    if ((err as { code?: string }).code === 'SQLITE_CONSTRAINT_FOREIGNKEY' && userOf(c)) return c.json({ error: 'Sign in again.', code: 'signed-out' }, 401)
    console.error(err)
    return c.json({ error: 'Internal error' }, 500)
  })

  app.get('/api/health', (c) => c.json({ ok: true }))

  app.get('/api/capabilities', async (c) => {
    await gpu.refresh()
    const access = accessFor(c)
    return c.json({
      owner: access.owner,
      gated: !!config.ownerToken,
      image: pickBackend(config.imageProvider, access),
      voice: pickBackend(config.voiceProvider, access),
      stt: pickBackend(config.sttProvider, access),
      llm: access.anthropicKey ? 'anthropic' : null,
      llmModel: config.llmModel,
      studyModel: study.model,
      consentLine: CONSENT_LINE,
      auth: { email: true, google: !!(config.googleClientId && config.googleClientSecret) },
    })
  })

  app.route('/api/rituals', ritualRoutes(db, limiter, ipOf))
  app.route('/api/sessions', sessionRoutes(db, limiter, ipOf))
  app.route('/api/challenges', challengeRoutes(db, limiter, ipOf))
  const anthropicKeyOf = (c: Context) => accessFor(c).anthropicKey
  app.route('/api/packs', packRoutes({ db, llm: study, limiter, ipOf, keyFor: anthropicKeyOf }))
  app.route('/api/study', studyRoutes({ llm: study, limiter, ipOf, keyFor: anthropicKeyOf }))

  app.post('/api/gen/image', async (c) => {
    const provider = providerOr('image', accessFor(c))
    if (!provider) return needsKey(c, 'image')
    if (!limiter.take(ipOf(c), 'image')) return c.json({ error: 'Rate limited' }, 429)
    const form = await c.req.formData().catch(() => null)
    if (!form) return c.json({ error: 'Expected multipart form' }, 400)
    const file = form.get('image')
    try {
      const out = await provider.image({
        prompt: String(form.get('prompt') ?? '').slice(0, 1000),
        strength: clamp(Number(form.get('strength') ?? 0.5), 0.05, 1),
        steps: clamp(Number(form.get('steps') ?? 2), 1, 8),
        size: clamp(Number(form.get('size') ?? 512), 256, 1024),
        seed: form.get('seed') ? Number(form.get('seed')) : undefined,
        image: file instanceof File ? new Uint8Array(await file.arrayBuffer()) : undefined,
      })
      return c.body(out.bytes as Uint8Array<ArrayBuffer>, 200, { 'Content-Type': out.contentType })
    } catch (err) {
      return fail(c, err)
    }
  })

  /**
   * Realtime img2img. Protocol: client sends a JSON `config` text message (prompt, strength,
   * steps, size, seed + credentials, since browsers can't set WS headers), then binary JPEG
   * frames. The server keeps one frame in flight and only the newest pending one.
   */
  app.get(
    '/api/gen/stream',
    upgradeWebSocket((c) => {
      const ip = ipOf(c)
      let settings = { prompt: '', strength: 0.5, steps: 2, size: 512, seed: 42 as number | undefined }
      let provider: Provider | null = null
      let busy = false
      let pending: Uint8Array | null = null
      let closed = false

      const run = async (frame: Uint8Array, ws: WSContext) => {
        if (!provider) return ws.send(JSON.stringify({ type: 'error', code: 'needs-key', message: 'No image provider available.' }))
        if (!limiter.take(ip, 'image')) return
        busy = true
        const started = Date.now()
        try {
          const out = await provider.image({ ...settings, image: frame })
          if (!closed) {
            ws.send(JSON.stringify({ type: 'meta', ms: Date.now() - started }))
            ws.send(out.bytes as Uint8Array<ArrayBuffer>)
          }
        } catch (err) {
          if (!closed) ws.send(JSON.stringify({ type: 'error', message: err instanceof Error ? err.message : 'failed' }))
        } finally {
          busy = false
          if (pending && !closed) {
            const next = pending
            pending = null
            void run(next, ws)
          }
        }
      }

      return {
        onMessage(evt, ws) {
          const data = evt.data
          if (typeof data === 'string') {
            try {
              const msg = JSON.parse(data)
              if (msg.type === 'config') {
                settings = {
                  prompt: String(msg.prompt ?? '').slice(0, 1000),
                  strength: clamp(Number(msg.strength ?? 0.5), 0.05, 1),
                  steps: clamp(Number(msg.steps ?? 2), 1, 8),
                  size: clamp(Number(msg.size ?? 512), 256, 768),
                  seed: msg.seed === null ? undefined : Number(msg.seed ?? 42),
                }
                provider = providerOr('image', accessOf({ ownerToken: msg.ownerToken, falKey: msg.falKey, anthropicKey: null }))
                ws.send(JSON.stringify({ type: 'ready', provider: provider ? 'ok' : null }))
              }
            } catch {
              /* ignore malformed */
            }
            return
          }
          const frame = toBytes(data)
          if (!frame) return
          if (busy) pending = frame
          else void run(frame, ws)
        },
        onClose() {
          closed = true
          pending = null
        },
      }
    }),
  )

  app.post('/api/stt', async (c) => {
    const provider = providerOr('stt', accessFor(c))
    if (!provider) return needsKey(c, 'speech-to-text')
    if (!limiter.take(ipOf(c), 'stt')) return c.json({ error: 'Rate limited' }, 429)
    const bytes = new Uint8Array(await c.req.arrayBuffer())
    if (bytes.length === 0 || bytes.length > 8_000_000) return c.json({ error: 'Audio must be 1 byte–8 MB' }, 400)
    try {
      const text = await provider.stt({ bytes, contentType: c.req.header('content-type') ?? 'audio/webm' })
      return c.json({ text })
    } catch (err) {
      return fail(c, err)
    }
  })

  app.post('/api/voices', async (c) => {
    const clientId = clientOf(c)
    if (!clientId) return c.json({ error: 'Missing client id' }, 400)
    if (!limiter.take(ipOf(c), 'write')) return c.json({ error: 'Rate limited' }, 429)
    const form = await c.req.formData().catch(() => null)
    const audio = form?.get('audio')
    const text = String(form?.get('text') ?? '')
    if (!(audio instanceof File)) return c.json({ error: 'Missing audio' }, 400)
    if (text.trim() !== CONSENT_LINE) return c.json({ error: 'Reference must be the consent line, read aloud by you.' }, 400)
    if (audio.size < 10_000 || audio.size > 4_000_000) return c.json({ error: 'Recording should be about 4–15 seconds.' }, 400)
    const id = voiceId()
    db.insert(voices).values({ id, clientId, userId: userOf(c)?.id ?? null, refAudio: Buffer.from(await audio.arrayBuffer()), refText: text.trim(), createdAt: Date.now() }).run()
    return c.json({ id }, 201)
  })

  app.post('/api/voice/speak', async (c) => {
    const provider = providerOr('voice', accessFor(c))
    if (!provider) return needsKey(c, 'voice')
    if (!limiter.take(ipOf(c), 'voice')) return c.json({ error: 'Rate limited' }, 429)
    const body = (await c.req.json().catch(() => null)) as { voiceId?: string; text?: string } | null
    const clientId = clientOf(c)
    if (!body?.voiceId || !body.text || !clientId) return c.json({ error: 'voiceId, text and client id required' }, 400)
    // Your voice speaks only for you: in the browser that recorded it, or anywhere you're signed in.
    const user = userOf(c)
    const owner = user ? or(eq(voices.clientId, clientId), eq(voices.userId, user.id)) : eq(voices.clientId, clientId)
    const voice = db.select().from(voices).where(and(eq(voices.id, body.voiceId), owner)).get()
    if (!voice) return c.json({ error: 'Voice not found. Record your own voice first.', code: 'no-voice' }, 404)
    try {
      const out = await provider.speak({ text: body.text.slice(0, 600), refAudio: new Uint8Array(voice.refAudio), refText: voice.refText })
      return c.body(out.bytes as Uint8Array<ArrayBuffer>, 200, { 'Content-Type': out.contentType })
    } catch (err) {
      return fail(c, err)
    }
  })

  app.route(
    '/api/llm',
    llmRoutes({
      model: config.llmModel,
      keyFor: (c) => accessFor(c).anthropicKey,
      allow: (c) => limiter.take(ipOf(c), 'llm'),
    }),
  )

  app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404))

  // ── The Vite app, served under /app in production ───────────────────────────
  if (process.env.NODE_ENV === 'production') {
    app.use('/app/*', serveStatic({ root: config.webDist, rewriteRequestPath: (p) => p.replace(/^\/app/, '') }))
    app.get('/app/*', serveStatic({ path: join(config.webDist, 'index.html') }))
    app.get('/app', (c) => c.redirect('/app/'))
  }

  // ── Everything else → the Next.js landing (SEO pages, gallery, share pages) ─
  if (config.landingUrl) {
    const base = config.landingUrl.replace(/\/$/, '')
    app.all('*', (c) => {
      const url = new URL(c.req.url)
      return proxy(`${base}${url.pathname}${url.search}`, { ...c.req, headers: { ...c.req.header(), 'x-forwarded-host': url.host, 'x-forwarded-for': ipOf(c) } })
    })
  }

  return { app, injectWebSocket }
}

const clamp = (n: number, lo: number, hi: number) => (Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo)

function toBytes(data: unknown): Uint8Array | null {
  if (data instanceof Uint8Array) return data
  if (data instanceof ArrayBuffer) return new Uint8Array(data)
  if (Array.isArray(data)) return Buffer.concat(data as Buffer[])
  return null
}
