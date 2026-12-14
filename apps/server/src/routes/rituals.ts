import { Hono } from 'hono'
import { z } from 'zod'
import { desc, eq, sql } from 'drizzle-orm'
import { customAlphabet } from 'nanoid'
import { graphSchema } from '@singularity/core'
import { rituals, type Db } from '../db'
import type { RateLimiter } from '../ratelimit'
import { userOf } from '../identity'

const slugId = customAlphabet('23456789abcdefghjkmnpqrstuvwxyz', 8)
const MAX_THUMB = 400_000

const createSchema = z.object({
  title: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).default(''),
  graph: graphSchema,
  thumbnail: z.string().max(MAX_THUMB * 1.4).optional(),
  parent: z.string().max(64).optional(),
})

function decodeThumb(dataUrl?: string): { bytes: Buffer; type: string } | null {
  if (!dataUrl) return null
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl)
  if (!m) return null
  const bytes = Buffer.from(m[2], 'base64')
  return bytes.length <= MAX_THUMB ? { bytes, type: m[1] } : null
}

export const summary = (r: typeof rituals.$inferSelect) => ({
  slug: r.slug,
  title: r.title,
  description: r.description,
  featured: !!r.featured,
  views: r.views,
  parent: r.parentSlug,
  createdAt: r.createdAt,
  thumbnail: r.thumbnail ? `/api/rituals/${r.slug}/thumbnail` : null,
})

export function ritualRoutes(db: Db, limiter: RateLimiter, ipOf: (c: any) => string) {
  const app = new Hono()

  app.get('/', (c) => {
    const limit = Math.min(Number(c.req.query('limit') ?? 48) || 48, 100)
    const offset = Math.max(Number(c.req.query('offset') ?? 0) || 0, 0)
    const featured = c.req.query('featured')
    const q = db.select().from(rituals)
    const rows = (featured === '1' ? q.where(eq(rituals.featured, 1)) : q)
      .orderBy(desc(rituals.featured), desc(rituals.createdAt))
      .limit(limit)
      .offset(offset)
      .all()
    return c.json({ rituals: rows.map(summary) })
  })

  app.post('/', async (c) => {
    if (!limiter.take(ipOf(c), 'write')) return c.json({ error: 'Slow down a little.' }, 429)
    const body = createSchema.safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'Invalid ritual', issues: body.error.issues.slice(0, 5) }, 400)
    const thumb = decodeThumb(body.data.thumbnail)
    const slug = slugId()
    db.insert(rituals)
      .values({
        slug,
        title: body.data.title,
        description: body.data.description,
        graph: JSON.stringify(body.data.graph),
        thumbnail: thumb?.bytes ?? null,
        thumbnailType: thumb?.type ?? null,
        parentSlug: body.data.parent ?? null,
        userId: userOf(c)?.id ?? null,
        createdAt: Date.now(),
      })
      .run()
    return c.json({ slug }, 201)
  })

  app.get('/:slug', (c) => {
    const row = db.select().from(rituals).where(eq(rituals.slug, c.req.param('slug'))).get()
    if (!row) return c.json({ error: 'Not found' }, 404)
    if (c.req.query('view') !== '0') {
      db.update(rituals).set({ views: sql`${rituals.views} + 1` }).where(eq(rituals.id, row.id)).run()
      row.views += 1
    }
    return c.json({ ...summary(row), graph: JSON.parse(row.graph) })
  })

  app.get('/:slug/thumbnail', (c) => {
    const row = db.select({ t: rituals.thumbnail, type: rituals.thumbnailType }).from(rituals).where(eq(rituals.slug, c.req.param('slug'))).get()
    if (!row?.t) return c.json({ error: 'No thumbnail' }, 404)
    return c.body(new Uint8Array(row.t), 200, { 'Content-Type': row.type ?? 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable' })
  })

  app.post('/:slug/fork', (c) => {
    if (!limiter.take(ipOf(c), 'write')) return c.json({ error: 'Slow down a little.' }, 429)
    const row = db.select().from(rituals).where(eq(rituals.slug, c.req.param('slug'))).get()
    if (!row) return c.json({ error: 'Not found' }, 404)
    const slug = slugId()
    db.insert(rituals)
      .values({ slug, title: `${row.title} (remix)`.slice(0, 80), description: row.description, graph: row.graph, thumbnail: row.thumbnail, thumbnailType: row.thumbnailType, parentSlug: row.slug, userId: userOf(c)?.id ?? null, createdAt: Date.now() })
      .run()
    return c.json({ slug }, 201)
  })

  return app
}

/** Upsert the built-in rituals so they have stable share links (/r/particle-mirror …). */
export function seedRituals(db: Db, builtins: { slug: string; title: string; description: string; graph: unknown }[]) {
  for (const b of builtins) {
    const existing = db.select({ id: rituals.id }).from(rituals).where(eq(rituals.slug, b.slug)).get()
    if (existing) db.update(rituals).set({ title: b.title, description: b.description, graph: JSON.stringify(b.graph), featured: 1 }).where(eq(rituals.id, existing.id)).run()
    else db.insert(rituals).values({ slug: b.slug, title: b.title, description: b.description, graph: JSON.stringify(b.graph), featured: 1, createdAt: Date.now() }).run()
  }
}
