import { Hono, type Context } from 'hono'
import { z } from 'zod'
import { and, asc, count, desc, eq, gt, lt, or, sql } from 'drizzle-orm'
import { customAlphabet } from 'nanoid'
import { checkNickname, checkTitle, PackSchema, publicView, scoreAttempt, type Pack, type SamplePack } from '@singularity/nodes/study'
import { packAttempts, packFlags, packs, type Db } from '../db'
import { takeClassroom, type RateLimiter } from '../ratelimit'
import { actorOf, clientOf, userOf } from '../identity'
import { StudyError, type StudyLlm } from '../study/llm'

const slugId = customAlphabet('23456789abcdefghjkmnpqrstuvwxyz', 10)

/** Distinct reports that hide an item from the shared quiz. */
export const FLAGS_TO_HIDE = 3
/** Leaderboards are kept this long (retention policy), then pruned. */
export const ATTEMPT_RETENTION_MS = 30 * 86_400_000
const MAX_PACK_JSON = 200_000

const FLAG_REASONS = ['wrong-answer', 'unclear', 'not-in-source', 'offensive', 'other'] as const

export interface PackDeps {
  db: Db
  llm: StudyLlm
  limiter: RateLimiter
  ipOf: (c: Context) => string
  keyFor: (c: Context) => string | undefined
}

function hiddenItems(db: Db, slug: string): Set<string> {
  const rows = db
    .select({ itemId: packFlags.itemId, n: count() })
    .from(packFlags)
    .where(eq(packFlags.packSlug, slug))
    .groupBy(packFlags.itemId)
    .all()
  return new Set(rows.filter((r) => r.n >= FLAGS_TO_HIDE).map((r) => r.itemId))
}

/** Ranks by score, then speed; ties go to whoever got there first. */
function rankOf(db: Db, slug: string, a: { score: number; durationMs: number; createdAt: number }) {
  const ahead = db
    .select({ n: count() })
    .from(packAttempts)
    .where(
      and(
        eq(packAttempts.packSlug, slug),
        or(
          gt(packAttempts.score, a.score),
          and(eq(packAttempts.score, a.score), lt(packAttempts.durationMs, a.durationMs)),
          and(eq(packAttempts.score, a.score), eq(packAttempts.durationMs, a.durationMs), lt(packAttempts.createdAt, a.createdAt)),
        ),
      ),
    )
    .get()
  return (ahead?.n ?? 0) + 1
}

/** Text the moderation pass reads: everything a stranger would see. */
const packText = (p: Pack) =>
  [p.title, ...p.items.flatMap((i) => [i.prompt, i.answer, i.explanation, ...(i.options?.map((o) => o.text) ?? []), ...i.hints])].join('\n').slice(0, 40_000)

/** Shared Study Packs: publish, play by link, report a bad question. */
export function packRoutes({ db, llm, limiter, ipOf, keyFor }: PackDeps) {
  const app = new Hono()

  app.post('/', async (c) => {
    const clientId = clientOf(c)
    if (!clientId) return c.json({ error: 'Missing client id' }, 400)
    const key = keyFor(c)
    if (!key) return c.json({ error: 'Sharing a pack needs an Anthropic key (it is checked before it goes live).', code: 'needs-key' }, 402)
    if (!takeClassroom(limiter, ipOf(c), actorOf(c), 'attempt')) return c.json({ error: 'Slow down a little.' }, 429)
    const raw = await c.req.text()
    if (raw.length > MAX_PACK_JSON) return c.json({ error: 'That pack is too big to share.' }, 413)
    const body = z
      .object({ pack: PackSchema, author: z.string().max(24).default(''), parentSlug: z.string().max(40).optional() })
      .safeParse((() => {
        try {
          return JSON.parse(raw)
        } catch {
          return null
        }
      })())
    if (!body.success) return c.json({ error: 'Invalid pack', issues: body.error.issues.slice(0, 5) }, 400)
    const { pack, parentSlug } = body.data
    const title = checkTitle(pack.title)
    if (!title.ok) return c.json({ error: title.reason }, 400)
    const author = body.data.author.trim()
    if (author) {
      const name = checkNickname(author)
      if (!name.ok) return c.json({ error: name.reason }, 400)
    }
    try {
      const verdict = await llm.moderate(key, packText(pack))
      if (!verdict.ok) return c.json({ error: verdict.reason || 'This pack can’t be shared.', code: 'moderated' }, 422)
    } catch (err) {
      if (err instanceof StudyError) return c.json({ error: err.message, ...(err.code ? { code: err.code } : {}) }, err.status)
      throw err
    }
    const parent = parentSlug ? db.select({ slug: packs.slug }).from(packs).where(eq(packs.slug, parentSlug)).get() : undefined
    const slug = slugId()
    db.insert(packs)
      .values({ slug, title: pack.title, pack, author, clientId, userId: userOf(c)?.id ?? null, parentSlug: parent?.slug ?? null, createdAt: Date.now() })
      .run()
    return c.json({ slug }, 201)
  })

  app.get('/:slug', (c) => {
    const slug = c.req.param('slug')
    const row = db.select().from(packs).where(eq(packs.slug, slug)).get()
    if (!row) return c.json({ error: 'Not found' }, 404)
    const pack = row.pack as unknown as Pack
    const view = publicView(pack, hiddenItems(db, slug))
    const top = db
      .select()
      .from(packAttempts)
      .where(eq(packAttempts.packSlug, slug))
      .orderBy(desc(packAttempts.score), asc(packAttempts.durationMs), asc(packAttempts.createdAt))
      .limit(10)
      .all()
    const stats = db
      .select({ n: count(), mastery: sql<number>`coalesce(avg(${packAttempts.score}), 0)` })
      .from(packAttempts)
      .where(eq(packAttempts.packSlug, slug))
      .get()
    const actor = actorOf(c)
    const mine = actor ? db.select().from(packAttempts).where(and(eq(packAttempts.packSlug, slug), eq(packAttempts.clientId, actor))).get() : undefined
    return c.json({
      slug: row.slug,
      author: row.author,
      featured: !!row.featured,
      parent: row.parentSlug,
      createdAt: row.createdAt,
      pack: view,
      board: top.map((a) => ({ name: a.name, score: a.score, correct: a.correct, total: a.total, durationMs: a.durationMs, createdAt: a.createdAt })),
      attempts: stats?.n ?? 0,
      mastery: Math.round(stats?.mastery ?? 0),
      you: mine ? { name: mine.name, score: mine.score, correct: mine.correct, total: mine.total, rank: rankOf(db, slug, mine) } : null,
    })
  })

  app.post('/:slug/attempts', async (c) => {
    // One first attempt per person: the account when signed in (on any device), else the browser.
    const clientId = actorOf(c)
    if (!clientId) return c.json({ error: 'Missing client id' }, 400)
    if (!takeClassroom(limiter, ipOf(c), clientId, 'attempt')) return c.json({ error: 'Slow down a little.' }, 429)
    const slug = c.req.param('slug')
    const row = db.select().from(packs).where(eq(packs.slug, slug)).get()
    if (!row) return c.json({ error: 'Not found' }, 404)
    const body = z
      .object({
        name: z.string().trim().min(1).max(24),
        answers: z.record(z.string().max(200)).refine((a) => Object.keys(a).length <= 100),
        durationMs: z.number().int().min(0).max(24 * 3600_000),
      })
      .safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'Invalid attempt' }, 400)
    const name = checkNickname(body.data.name)
    if (!name.ok) return c.json({ error: name.reason, code: 'bad-name' }, 400)
    const pack = row.pack as unknown as Pack
    const result = scoreAttempt(pack, body.data.answers, hiddenItems(db, slug))
    const createdAt = Date.now()
    const inserted = db
      .insert(packAttempts)
      .values({ packSlug: slug, clientId, name: body.data.name, correct: result.correct, total: result.total, score: result.score, durationMs: body.data.durationMs, createdAt })
      .onConflictDoNothing()
      .run()
    const firstAttempt = inserted.changes > 0
    const first = db.select().from(packAttempts).where(and(eq(packAttempts.packSlug, slug), eq(packAttempts.clientId, clientId))).get()
    return c.json(
      {
        ...result,
        firstAttempt,
        /** The score that counts on the board (the first one). */
        boardScore: first?.score ?? result.score,
        rank: first ? rankOf(db, slug, first) : null,
        /** Answers, explanations and quotes, now that this browser has answered. */
        pack,
      },
      201,
    )
  })

  app.post('/:slug/flags', async (c) => {
    const clientId = actorOf(c)
    if (!clientId) return c.json({ error: 'Missing client id' }, 400)
    if (!takeClassroom(limiter, ipOf(c), clientId, 'attempt')) return c.json({ error: 'Slow down a little.' }, 429)
    const slug = c.req.param('slug')
    const row = db.select({ pack: packs.pack }).from(packs).where(eq(packs.slug, slug)).get()
    if (!row) return c.json({ error: 'Not found' }, 404)
    const body = z.object({ itemId: z.string().min(1).max(40), reason: z.enum(FLAG_REASONS) }).safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'Invalid report' }, 400)
    if (!(row.pack as unknown as Pack).items.some((i) => i.id === body.data.itemId)) return c.json({ error: 'No such question' }, 404)
    db.insert(packFlags).values({ packSlug: slug, clientId, ...body.data, createdAt: Date.now() }).onConflictDoNothing().run()
    return c.json({ ok: true }, 201)
  })

  return app
}

/** Built-in sample packs, always present and featured; content is refreshed from code on start. */
export function seedPacks(db: Db, samples: SamplePack[]) {
  for (const s of samples) {
    const existing = db.select({ id: packs.id }).from(packs).where(eq(packs.slug, s.slug)).get()
    if (existing) db.update(packs).set({ title: s.pack.title, pack: s.pack, featured: 1 }).where(eq(packs.id, existing.id)).run()
    else db.insert(packs).values({ slug: s.slug, title: s.pack.title, pack: s.pack, author: 'Singularity', clientId: 'builtin', featured: 1, createdAt: Date.now() }).run()
  }
}

/** Drops leaderboard entries older than the retention window. Returns how many went. */
export function prunePackAttempts(db: Db, now = Date.now()) {
  return db.delete(packAttempts).where(lt(packAttempts.createdAt, now - ATTEMPT_RETENTION_MS)).run().changes
}
