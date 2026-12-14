import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { z } from 'zod'
import { and, count, desc, eq, getTableColumns, isNull, sql } from 'drizzle-orm'
import { MAX_PREFS_CHARS, pickSyncedPrefs } from '@singularity/core'
import {
  cleanStudyExport,
  laterCard,
  LocalPackSchema,
  LogEntrySchema,
  MAX_STUDY_PACKS,
  reconcileCards,
  SrsCardSchema,
  type LocalPack,
  type LogEntry,
  type SrsCard,
  type StudyExport,
} from '@singularity/nodes/study'
import { challenges, packs, rituals, sessions, studyCards, studyPacks, studyReviews, userPrefs, voices, type Db } from '../db'
import { clientOf, requireUser, userOf } from '../identity'
import type { RateLimiter } from '../ratelimit'

const MB = 1024 * 1024
const tooBig = (c: Context) => c.json({ error: 'That is too big to save.' }, 413)

type PackRow = typeof studyPacks.$inferSelect
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

const toLocal = (r: PackRow): LocalPack => ({
  id: r.id,
  pack: r.pack as unknown as LocalPack['pack'],
  pages: r.pages ?? null,
  origin: r.origin,
  slug: r.slug,
  parentSlug: r.parentSlug,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
})

const packValues = (userId: string, p: LocalPack) => ({
  userId,
  id: p.id,
  pack: p.pack as unknown as Record<string, unknown>,
  pages: p.pages,
  origin: p.origin,
  slug: p.slug,
  parentSlug: p.parentSlug ?? null,
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
})

const cardValues = (userId: string, c: SrsCard) => ({ userId, packId: c.packId, itemId: c.itemId, card: c as unknown as Record<string, unknown>, due: c.due })

function putCard(tx: Tx | Db, userId: string, c: SrsCard) {
  const v = cardValues(userId, c)
  tx.insert(studyCards)
    .values(v)
    .onConflictDoUpdate({ target: [studyCards.userId, studyCards.packId, studyCards.itemId], set: { card: v.card, due: v.due } })
    .run()
}

const cardsOf = (tx: Tx | Db, userId: string, packId: string) =>
  tx
    .select({ card: studyCards.card })
    .from(studyCards)
    .where(and(eq(studyCards.userId, userId), eq(studyCards.packId, packId)))
    .all()
    .map((r) => r.card as unknown as SrsCard)

/** Gives new items a card and drops the cards of deleted items, exactly as the browser store does. */
function syncCards(tx: Tx, userId: string, p: LocalPack, now: number) {
  const existing = cardsOf(tx, userId, p.id)
  const { add, remove } = reconcileCards(p.id, p.pack.items.map((i) => i.id), existing, now)
  const gone = new Set(remove)
  for (const c of existing) if (gone.has(c.key)) tx.delete(studyCards).where(and(eq(studyCards.userId, userId), eq(studyCards.packId, p.id), eq(studyCards.itemId, c.itemId))).run()
  for (const c of add) putCard(tx, userId, c)
}

const addLog = (tx: Tx, userId: string, l: LogEntry) =>
  tx.insert(studyReviews).values({ userId, packId: l.packId, itemId: l.itemId, entry: l as unknown as Record<string, unknown>, reviewedAt: l.at }).run()

const packCount = (db: Db | Tx, userId: string) => db.select({ n: count() }).from(studyPacks).where(eq(studyPacks.userId, userId)).get()?.n ?? 0

/** Everything Study holds for a user, in the same shape as a browser export. */
export function studyExportOf(db: Db, userId: string): StudyExport {
  const packRows = db.select().from(studyPacks).where(eq(studyPacks.userId, userId)).orderBy(desc(studyPacks.updatedAt)).all()
  const cards = db.select({ card: studyCards.card }).from(studyCards).where(eq(studyCards.userId, userId)).all()
  const log = db.select({ entry: studyReviews.entry }).from(studyReviews).where(eq(studyReviews.userId, userId)).orderBy(studyReviews.id).all()
  return {
    app: 'singularity-study',
    version: 1,
    exportedAt: Date.now(),
    packs: packRows.map(toLocal),
    cards: cards.map((r) => r.card as unknown as SrsCard),
    log: log.map((r) => r.entry as unknown as LogEntry),
  }
}

export interface ClaimResult {
  sessions: number
  voices: number
  published: number
  packs: number
  updated: number
}

/**
 * Moves one browser's data into an account. Idempotent: rows already owned are left alone, a pack
 * already in the account keeps whichever copy changed last, cards keep the later review, and log
 * lines come in only with packs that were new, so claiming twice never doubles history.
 */
export function claim(db: Db, userId: string, clientId: string | null, data: StudyExport | null, now = Date.now()): ClaimResult {
  return db.transaction((tx) => {
    const result: ClaimResult = { sessions: 0, voices: 0, published: 0, packs: 0, updated: 0 }
    if (clientId) {
      result.sessions = tx.update(sessions).set({ userId }).where(and(eq(sessions.clientId, clientId), isNull(sessions.userId))).run().changes
      result.voices = tx.update(voices).set({ userId }).where(and(eq(voices.clientId, clientId), isNull(voices.userId))).run().changes
      result.published =
        tx.update(packs).set({ userId }).where(and(eq(packs.clientId, clientId), isNull(packs.userId))).run().changes +
        tx.update(challenges).set({ userId }).where(and(eq(challenges.clientId, clientId), isNull(challenges.userId))).run().changes
    }
    if (!data) return result
    let room = MAX_STUDY_PACKS - packCount(tx, userId)
    for (const p of data.packs) {
      const mine = data.cards.filter((c) => c.packId === p.id)
      const existing = tx.select({ updatedAt: studyPacks.updatedAt }).from(studyPacks).where(and(eq(studyPacks.userId, userId), eq(studyPacks.id, p.id))).get()
      if (!existing) {
        if (room <= 0) continue
        room--
        tx.insert(studyPacks).values(packValues(userId, p)).run()
        const items = new Set(p.pack.items.map((i) => i.id))
        for (const c of mine) if (items.has(c.itemId)) putCard(tx, userId, c)
        for (const l of data.log) if (l.packId === p.id) addLog(tx, userId, l)
        result.packs++
      } else {
        if (p.updatedAt > existing.updatedAt) {
          const { userId: _u, id: _i, ...set } = packValues(userId, p)
          tx.update(studyPacks).set(set).where(and(eq(studyPacks.userId, userId), eq(studyPacks.id, p.id))).run()
          result.updated++
        }
        const have = new Map(cardsOf(tx, userId, p.id).map((c) => [c.key, c]))
        for (const c of mine) {
          const cur = have.get(c.key)
          if (!cur || laterCard(cur, c) === c) putCard(tx, userId, c)
        }
      }
      const final = toLocal(tx.select().from(studyPacks).where(and(eq(studyPacks.userId, userId), eq(studyPacks.id, p.id))).get()!)
      syncCards(tx, userId, final, now)
    }
    return result
  })
}

/** The signed-in person's own data: Study state, preferences, claim, export. */
export function meRoutes({ db, limiter }: { db: Db; limiter: RateLimiter }) {
  const app = new Hono()

  const writer = (c: Context) => {
    const user = requireUser(c)
    if (user instanceof Response) return user
    if (!limiter.take(`u:${user.id}`, 'account')) return c.json({ error: 'Slow down a little.' }, 429)
    return user
  }

  app.get('/', (c) => {
    const u = userOf(c)
    return c.json({ user: u ? { id: u.id, name: u.name, email: u.email, image: u.image ?? null, emailVerified: u.emailVerified, createdAt: u.createdAt } : null })
  })

  // ── Study ──────────────────────────────────────────────────────────────────────────────────

  /** The list is light: no source pages (they can reach 120k characters a pack) and no log. */
  app.get('/study', (c) => {
    const user = requireUser(c)
    if (user instanceof Response) return user
    const { pages: _p, ...cols } = getTableColumns(studyPacks)
    const rows = db
      .select({ ...cols, hasPages: sql<number>`${studyPacks.pages} is not null` })
      .from(studyPacks)
      .where(eq(studyPacks.userId, user.id))
      .orderBy(desc(studyPacks.updatedAt))
      .all()
    const cards = db.select({ card: studyCards.card }).from(studyCards).where(eq(studyCards.userId, user.id)).all()
    return c.json({
      packs: rows.map(({ hasPages, ...r }) => ({ ...toLocal({ ...r, pages: null }), hasPages: !!hasPages })),
      cards: cards.map((r) => r.card),
    })
  })

  app.get('/study/packs/:id', (c) => {
    const user = requireUser(c)
    if (user instanceof Response) return user
    const row = db.select().from(studyPacks).where(and(eq(studyPacks.userId, user.id), eq(studyPacks.id, c.req.param('id')))).get()
    if (!row) return c.json({ error: 'Not found' }, 404)
    return c.json({ pack: toLocal(row) })
  })

  app.put('/study/packs/:id', bodyLimit({ maxSize: 4 * MB, onError: tooBig }), async (c) => {
    const user = writer(c)
    if (user instanceof Response) return user
    const body = LocalPackSchema.safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'Invalid pack', issues: body.error.issues.slice(0, 5) }, 400)
    const p = body.data
    if (p.id !== c.req.param('id')) return c.json({ error: 'Pack id does not match the URL' }, 400)
    const now = Date.now()
    const full = db.transaction((tx) => {
      const existing = tx.select({ id: studyPacks.id }).from(studyPacks).where(and(eq(studyPacks.userId, user.id), eq(studyPacks.id, p.id))).get()
      if (existing) {
        const { userId: _u, id: _i, ...set } = packValues(user.id, p)
        tx.update(studyPacks).set(set).where(and(eq(studyPacks.userId, user.id), eq(studyPacks.id, p.id))).run()
      } else {
        if (packCount(tx, user.id) >= MAX_STUDY_PACKS) return true
        tx.insert(studyPacks).values(packValues(user.id, p)).run()
      }
      syncCards(tx, user.id, p, now)
      return false
    })
    if (full) return c.json({ error: `An account keeps up to ${MAX_STUDY_PACKS} packs. Delete one to make room.`, code: 'too-many-packs' }, 422)
    return c.json({ ok: true })
  })

  app.delete('/study/packs/:id', (c) => {
    const user = writer(c)
    if (user instanceof Response) return user
    const gone = db.delete(studyPacks).where(and(eq(studyPacks.userId, user.id), eq(studyPacks.id, c.req.param('id')))).run().changes
    return gone ? c.json({ ok: true }) : c.json({ error: 'Not found' }, 404)
  })

  app.post('/study/reviews', async (c) => {
    const user = writer(c)
    if (user instanceof Response) return user
    const body = z.object({ card: SrsCardSchema, entry: LogEntrySchema }).safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'Invalid review', issues: body.error.issues.slice(0, 5) }, 400)
    const { card, entry } = body.data
    if (entry.packId !== card.packId || entry.itemId !== card.itemId) return c.json({ error: 'The review and card disagree' }, 400)
    const ok = db.transaction((tx) => {
      const pack = tx.select({ id: studyPacks.id }).from(studyPacks).where(and(eq(studyPacks.userId, user.id), eq(studyPacks.id, card.packId))).get()
      if (!pack) return false
      putCard(tx, user.id, card)
      addLog(tx, user.id, entry)
      return true
    })
    return ok ? c.json({ ok: true }, 201) : c.json({ error: 'Not found' }, 404)
  })

  // ── Claim: move this browser's data into the account ───────────────────────────────────────

  app.post('/claim', bodyLimit({ maxSize: 64 * MB, onError: tooBig }), async (c) => {
    const user = writer(c)
    if (user instanceof Response) return user
    const raw = await c.req.text()
    let data: StudyExport | null = null
    if (raw.trim()) {
      try {
        data = cleanStudyExport(JSON.parse(raw))
      } catch (err) {
        return c.json({ error: err instanceof Error ? err.message : 'Invalid export' }, 400)
      }
    }
    return c.json(claim(db, user.id, clientOf(c), data))
  })

  // ── Preferences ────────────────────────────────────────────────────────────────────────────

  app.get('/prefs', (c) => {
    const user = requireUser(c)
    if (user instanceof Response) return user
    const row = db.select().from(userPrefs).where(eq(userPrefs.userId, user.id)).get()
    return c.json({ prefs: row?.data ?? null, updatedAt: row?.updatedAt ?? null })
  })

  app.put('/prefs', bodyLimit({ maxSize: MAX_PREFS_CHARS * 2, onError: tooBig }), async (c) => {
    const user = writer(c)
    if (user instanceof Response) return user
    const prefs = pickSyncedPrefs(await c.req.json().catch(() => null)) as Record<string, string>
    if (JSON.stringify(prefs).length > MAX_PREFS_CHARS) return tooBig(c)
    const updatedAt = Date.now()
    db.insert(userPrefs).values({ userId: user.id, data: prefs, updatedAt }).onConflictDoUpdate({ target: userPrefs.userId, set: { data: prefs, updatedAt } }).run()
    return c.json({ prefs, updatedAt })
  })

  // ── Export ─────────────────────────────────────────────────────────────────────────────────

  app.get('/export', (c) => {
    const user = requireUser(c)
    if (user instanceof Response) return user
    const body = {
      app: 'singularity-account',
      exportedAt: Date.now(),
      user: { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt },
      study: studyExportOf(db, user.id),
      sessions: db
        .select()
        .from(sessions)
        .where(eq(sessions.userId, user.id))
        .orderBy(desc(sessions.createdAt))
        .all()
        .map(({ clientId: _c, userId: _u, ...r }) => r),
      voices: db.select({ id: voices.id, createdAt: voices.createdAt }).from(voices).where(eq(voices.userId, user.id)).all(),
      prefs: db.select().from(userPrefs).where(eq(userPrefs.userId, user.id)).get()?.data ?? {},
      published: {
        packs: db.select({ slug: packs.slug, title: packs.title, createdAt: packs.createdAt }).from(packs).where(eq(packs.userId, user.id)).all(),
        challenges: db.select({ slug: challenges.slug, exercise: challenges.exercise, createdAt: challenges.createdAt }).from(challenges).where(eq(challenges.userId, user.id)).all(),
        rituals: db.select({ slug: rituals.slug, title: rituals.title, createdAt: rituals.createdAt }).from(rituals).where(eq(rituals.userId, user.id)).all(),
      },
    }
    return c.body(JSON.stringify(body), 200, {
      'content-type': 'application/json',
      'content-disposition': `attachment; filename="singularity-account-${new Date().toISOString().slice(0, 10)}.json"`,
    })
  })

  return app
}
