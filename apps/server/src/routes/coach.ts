import { Hono, type Context } from 'hono'
import { z } from 'zod'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { customAlphabet } from 'nanoid'
import { EXERCISE_IDS } from '@singularity/core'
import { challengeAttempts, challenges, sessions, type Db } from '../db'
import { takeClassroom, type RateLimiter } from '../ratelimit'
import { actorOf, clientOf, userOf } from '../identity'

const slugId = customAlphabet('23456789abcdefghjkmnpqrstuvwxyz', 8)
const name = z.string().trim().min(1).max(24)
const exercise = z.enum(EXERCISE_IDS as [string, ...string[]])

const sessionSchema = z.object({
  kind: z.enum(['reps', 'speech', 'pulse', 'desk', 'translate', 'hands', 'study']),
  detail: z.string().max(40).default(''),
  value: z.number().int().min(0).max(1_000_000),
  score: z.number().int().min(0).max(100).nullable().optional(),
  durationMs: z.number().int().min(0).max(24 * 3600_000),
  data: z.record(z.unknown()).optional(),
})

export { clientOf }

/** History of finished coach sessions: per account when signed in, else per browser. */
export function sessionRoutes(db: Db, limiter: RateLimiter, ipOf: (c: Context) => string) {
  const app = new Hono()

  app.get('/', (c) => {
    const clientId = clientOf(c)
    const user = userOf(c)
    if (!clientId && !user) return c.json({ error: 'Missing client id' }, 400)
    const kind = sessionSchema.shape.kind.safeParse(c.req.query('kind'))
    // A guest sees only this browser's unclaimed sessions; once claimed they belong to the account.
    const who = user ? eq(sessions.userId, user.id) : and(eq(sessions.clientId, clientId!), isNull(sessions.userId))
    const where = kind.success ? and(who, eq(sessions.kind, kind.data)) : who
    const rows = db.select().from(sessions).where(where).orderBy(desc(sessions.createdAt)).limit(200).all()
    return c.json({ sessions: rows.map(({ clientId: _, userId: _u, ...r }) => r) })
  })

  app.post('/', async (c) => {
    const clientId = clientOf(c)
    if (!clientId) return c.json({ error: 'Missing client id' }, 400)
    if (!limiter.take(ipOf(c), 'write')) return c.json({ error: 'Slow down a little.' }, 429)
    const body = sessionSchema.safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'Invalid session', issues: body.error.issues.slice(0, 5) }, 400)
    const data = body.data.data && JSON.stringify(body.data.data).length <= 20_000 ? body.data.data : null
    const row = db
      .insert(sessions)
      .values({ ...body.data, score: body.data.score ?? null, data, clientId, userId: userOf(c)?.id ?? null, createdAt: Date.now() })
      .returning({ id: sessions.id })
      .get()
    return c.json({ id: row.id }, 201)
  })

  return app
}

/** "Beat my 42 push-ups" links and their leaderboards. */
export function challengeRoutes(db: Db, limiter: RateLimiter, ipOf: (c: Context) => string) {
  const app = new Hono()

  app.post('/', async (c) => {
    const clientId = clientOf(c)
    if (!clientId) return c.json({ error: 'Missing client id' }, 400)
    if (!limiter.take(ipOf(c), 'write')) return c.json({ error: 'Slow down a little.' }, 429)
    const body = z.object({ exercise, target: z.number().int().min(1).max(10_000), name }).safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'Invalid challenge', issues: body.error.issues.slice(0, 5) }, 400)
    const slug = slugId()
    db.insert(challenges).values({ ...body.data, slug, clientId, userId: userOf(c)?.id ?? null, createdAt: Date.now() }).run()
    return c.json({ slug }, 201)
  })

  app.get('/:slug', (c) => {
    const ch = db.select().from(challenges).where(eq(challenges.slug, c.req.param('slug'))).get()
    if (!ch) return c.json({ error: 'Not found' }, 404)
    const attempts = db
      .select()
      .from(challengeAttempts)
      .where(eq(challengeAttempts.challengeSlug, ch.slug))
      .orderBy(desc(challengeAttempts.count), challengeAttempts.createdAt)
      .limit(20)
      .all()
    return c.json({
      slug: ch.slug,
      exercise: ch.exercise,
      target: ch.target,
      name: ch.name,
      createdAt: ch.createdAt,
      attempts: attempts.map((a) => ({ name: a.name, count: a.count, formScore: a.formScore, beat: a.count > ch.target, createdAt: a.createdAt })),
    })
  })

  app.post('/:slug/attempts', async (c) => {
    if (!takeClassroom(limiter, ipOf(c), actorOf(c), 'attempt')) return c.json({ error: 'Slow down a little.' }, 429)
    const ch = db.select({ slug: challenges.slug, target: challenges.target }).from(challenges).where(eq(challenges.slug, c.req.param('slug'))).get()
    if (!ch) return c.json({ error: 'Not found' }, 404)
    const body = z
      .object({ name, count: z.number().int().min(0).max(10_000), formScore: z.number().int().min(0).max(100).nullable().optional() })
      .safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'Invalid attempt' }, 400)
    db.insert(challengeAttempts).values({ ...body.data, formScore: body.data.formScore ?? null, challengeSlug: ch.slug, createdAt: Date.now() }).run()
    return c.json({ beat: body.data.count > ch.target }, 201)
  })

  return app
}
