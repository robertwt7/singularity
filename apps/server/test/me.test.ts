import { describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { CONSENT_LINE } from '@singularity/core'
import { newCard, review, SAMPLE_PACKS, type LocalPack, type LogEntry, type StudyExport } from '@singularity/nodes/study'
import { authUser, challenges, packs, sessions, studyCards, studyPacks, studyReviews, userPrefs, voices } from '../src/db'
import type { Provider } from '../src/providers/types'
import type { StudyLlm } from '../src/study/llm'
import { browser, setupAccounts } from './accounts'

const sample = SAMPLE_PACKS[0]
const T = Date.UTC(2026, 11, 14, 9)
const local = (over: Partial<LocalPack> = {}): LocalPack => ({
  id: 'pack-1',
  pack: sample.pack,
  pages: sample.pages,
  origin: 'own',
  slug: null,
  createdAt: T,
  updatedAt: T,
  ...over,
})
const logOf = (r: ReturnType<typeof review>): LogEntry => ({ ...r.entry, confidence: 'sure', hintsUsed: 0 })
const exportOf = (packs: LocalPack[], cards = packs.flatMap((p) => p.pack.items.map((i) => newCard(p.id, i.id, T))), log: LogEntry[] = []): StudyExport => ({
  app: 'singularity-study',
  version: 1,
  exportedAt: T,
  packs,
  cards,
  log,
})

const okLlm: StudyLlm = {
  model: 'fake',
  generate: async () => ({ title: 'x', items: [] }),
  transcribe: async () => [],
  grade: async () => ({ verdict: 'correct', met: [], missing: '', feedback: '' }),
  moderate: async () => ({ ok: true, reason: '' }),
}
const fakeProvider: Provider = {
  image: async () => ({ bytes: new Uint8Array(), contentType: 'image/jpeg' }),
  stt: async () => '',
  speak: async (req) => ({ bytes: new TextEncoder().encode(`wav:${req.text}`), contentType: 'audio/wav' }),
}

async function signedIn(email = 'ada@example.com', deps = {}) {
  const env = setupAccounts({}, deps)
  const a = browser(env.app)
  const { user } = await a.signUp(email)
  return { ...env, a, userId: user.id }
}

const session = { kind: 'reps', detail: 'pushup', value: 12, score: 80, durationMs: 30_000 }

describe('/api/me study', () => {
  it('round-trips a pack with its pages, and lists packs without them', async () => {
    const { a } = await signedIn()
    expect((await a.put('/api/me/study/packs/pack-1', local())).status).toBe(200)
    const one = await (await a.get('/api/me/study/packs/pack-1')).json()
    expect(one.pack).toEqual({ ...local(), parentSlug: null })
    const list = await (await a.get('/api/me/study')).json()
    expect(list.packs).toHaveLength(1)
    expect(list.packs[0]).toMatchObject({ id: 'pack-1', pages: null, hasPages: true })
    expect(list.cards).toHaveLength(sample.pack.items.length)
    expect(list.cards.every((c: { due: number }) => c.due > 0)).toBe(true)
  })

  it('rejects a pack whose id does not match, or that is invalid', async () => {
    const { a } = await signedIn()
    expect((await a.put('/api/me/study/packs/other', local())).status).toBe(400)
    expect((await a.put('/api/me/study/packs/pack-1', { ...local(), pack: { title: 'x' } })).status).toBe(400)
    expect((await a.put('/api/me/study/packs/pack-1', { ...local(), pages: [{ page: 1, text: 'x'.repeat(130_000) }] })).status).toBe(400)
  })

  it('refuses a body over 4 MB', async () => {
    const { a } = await signedIn()
    const res = await a.put('/api/me/study/packs/pack-1', 'x'.repeat(4 * 1024 * 1024 + 10))
    expect(res.status).toBe(413)
  })

  it('reconciles cards when items change, keeping the schedule of the rest', async () => {
    const { a, db, userId } = await signedIn()
    await a.put('/api/me/study/packs/pack-1', local())
    const first = sample.pack.items[0]
    const card = (await (await a.get('/api/me/study')).json()).cards.find((c: { itemId: string }) => c.itemId === first.id)
    const r = review(card, 4, T + 1000)
    expect((await a.post('/api/me/study/reviews', { card: r.card, entry: logOf(r) })).status).toBe(201)
    const fewer = { ...sample.pack, items: sample.pack.items.slice(0, 2) }
    await a.put('/api/me/study/packs/pack-1', local({ pack: fewer, updatedAt: T + 2000 }))
    const rows = db.select().from(studyCards).where(eq(studyCards.userId, userId)).all()
    expect(rows.map((r) => r.itemId).sort()).toEqual(fewer.items.map((i) => i.id).sort())
    expect(rows.find((x) => x.itemId === first.id)!.due).toBe(r.card.due)
  })

  it('records a review: the card moves and the log grows', async () => {
    const { a, db, userId } = await signedIn()
    await a.put('/api/me/study/packs/pack-1', local())
    const card = (await (await a.get('/api/me/study')).json()).cards[0]
    const r = review(card, 3, Date.now())
    await a.post('/api/me/study/reviews', { card: r.card, entry: logOf(r) })
    const after = (await (await a.get('/api/me/study')).json()).cards.find((c: { key: string }) => c.key === card.key)
    expect(after.due).toBe(r.card.due)
    expect(after.due).toBeGreaterThan(card.due)
    const log = db.select().from(studyReviews).where(eq(studyReviews.userId, userId)).all()
    expect(log).toHaveLength(1)
    expect(log[0].entry).toMatchObject({ grade: 3, confidence: 'sure' })
    // A review for a pack the account doesn't have.
    const stray = review(newCard('nope', 'x', T), 3, T)
    expect((await a.post('/api/me/study/reviews', { card: stray.card, entry: logOf(stray) })).status).toBe(404)
  })

  it('keeps one person out of another person’s packs', async () => {
    const { app, a } = await signedIn()
    await a.put('/api/me/study/packs/pack-1', local())
    const b = browser(app)
    await b.signUp('bob@example.com')
    expect((await b.get('/api/me/study/packs/pack-1')).status).toBe(404)
    expect((await b.del('/api/me/study/packs/pack-1')).status).toBe(404)
    const card = (await (await a.get('/api/me/study')).json()).cards[0]
    const r = review(card, 3, T)
    expect((await b.post('/api/me/study/reviews', { card: r.card, entry: logOf(r) })).status).toBe(404)
    expect((await (await b.get('/api/me/study')).json()).packs).toEqual([])
    // Bob writing a pack with the same id makes his own copy, not a change to Ada's.
    await b.put('/api/me/study/packs/pack-1', local({ pack: { ...sample.pack, title: 'Bob’s' } }))
    expect((await (await a.get('/api/me/study/packs/pack-1')).json()).pack.pack.title).toBe(sample.pack.title)
  })

  it('deletes a pack with its cards and log', async () => {
    const { a, db, userId } = await signedIn()
    await a.put('/api/me/study/packs/pack-1', local())
    const card = (await (await a.get('/api/me/study')).json()).cards[0]
    const r = review(card, 3, T)
    await a.post('/api/me/study/reviews', { card: r.card, entry: logOf(r) })
    expect((await a.del('/api/me/study/packs/pack-1')).status).toBe(200)
    expect(db.select().from(studyCards).where(eq(studyCards.userId, userId)).all()).toEqual([])
    expect(db.select().from(studyReviews).where(eq(studyReviews.userId, userId)).all()).toEqual([])
  })

  it('caps how many packs an account keeps', async () => {
    const { a, db, userId } = await signedIn()
    const now = Date.now()
    db.insert(studyPacks)
      .values(Array.from({ length: 500 }, (_, i) => ({ userId, id: `p${i}`, pack: sample.pack as never, pages: null, origin: 'own' as const, slug: null, parentSlug: null, createdAt: now, updatedAt: now })))
      .run()
    const res = await a.put('/api/me/study/packs/one-too-many', local({ id: 'one-too-many' }))
    expect(res.status).toBe(422)
    expect((await res.json()).code).toBe('too-many-packs')
    // Updating one that exists still works.
    expect((await a.put('/api/me/study/packs/p0', local({ id: 'p0' }))).status).toBe(200)
  })
})

describe('/api/me claim', () => {
  it('moves this browser’s sessions, voice and published links, and imports packs', async () => {
    const { app, db } = setupAccounts({}, { studyLlm: okLlm })
    const a = browser(app)
    // As a guest.
    await a.post('/api/sessions', session)
    const form = new FormData()
    form.set('text', CONSENT_LINE)
    form.set('audio', new Blob([new Uint8Array(20_000)], { type: 'audio/wav' }), 'r.wav')
    expect((await a.post('/api/voices', form)).status).toBe(201)
    await a.post('/api/challenges', { exercise: 'pushup', target: 10, name: 'Ada' })
    await a.post('/api/packs', { pack: sample.pack, author: 'Ada' }, { 'x-anthropic-key': 'sk' })
    expect((await (await a.get('/api/sessions')).json()).sessions).toHaveLength(1)

    const { user } = await a.signUp('ada@example.com')
    // Signed in but unclaimed: the guest history isn't the account's yet.
    expect((await (await a.get('/api/sessions')).json()).sessions).toHaveLength(0)

    const card = newCard('pack-1', sample.pack.items[0].id, T)
    const r = review(card, 3, T + 1)
    const data = exportOf([local()], [r.card], [logOf(r)])
    const res = await a.post('/api/me/claim', data)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ sessions: 1, voices: 1, published: 2, packs: 1, updated: 0 })
    expect((await (await a.get('/api/sessions')).json()).sessions).toHaveLength(1)
    expect(db.select().from(voices).get()!.userId).toBe(user.id)
    expect(db.select().from(challenges).get()!.userId).toBe(user.id)
    // The reviewed card kept its schedule; the other items got fresh cards.
    const cards = db.select().from(studyCards).where(eq(studyCards.userId, user.id)).all()
    expect(cards).toHaveLength(sample.pack.items.length)
    expect(cards.find((c) => c.itemId === card.itemId)!.due).toBe(r.card.due)
    expect(db.select().from(studyReviews).all()).toHaveLength(1)

    // Claiming again changes nothing and doubles no history.
    const again = await (await a.post('/api/me/claim', data)).json()
    expect(again).toEqual({ sessions: 0, voices: 0, published: 0, packs: 0, updated: 0 })
    expect(db.select().from(studyReviews).all()).toHaveLength(1)
    expect(db.select().from(studyPacks).all()).toHaveLength(1)
  })

  it('merges a pack the account already has: newer copy and later reviews win', async () => {
    const { a, db, userId } = await signedIn()
    await a.put('/api/me/study/packs/pack-1', local({ updatedAt: T + 10 }))
    const card = (await (await a.get('/api/me/study')).json()).cards[0]
    const older = await (await a.post('/api/me/claim', exportOf([local({ pack: { ...sample.pack, title: 'Old' }, updatedAt: T })], []))).json()
    expect(older.updated).toBe(0)
    expect((await (await a.get('/api/me/study/packs/pack-1')).json()).pack.pack.title).toBe(sample.pack.title)
    const r = review(card, 4, T + 100)
    const newer = await (await a.post('/api/me/claim', exportOf([local({ pack: { ...sample.pack, title: 'New' }, updatedAt: T + 20 })], [r.card], [logOf(r)]))).json()
    expect(newer.updated).toBe(1)
    expect((await (await a.get('/api/me/study/packs/pack-1')).json()).pack.pack.title).toBe('New')
    expect(db.select().from(studyCards).where(eq(studyCards.itemId, card.itemId)).get()!.due).toBe(r.card.due)
    // An updated pack's log is not appended (it may already be there from an earlier claim).
    expect(db.select().from(studyReviews).where(eq(studyReviews.userId, userId)).all()).toHaveLength(0)
  })

  it('works with an empty device and rejects junk', async () => {
    const { a } = await signedIn()
    expect(await (await a.post('/api/me/claim', '')).json()).toEqual({ sessions: 0, voices: 0, published: 0, packs: 0, updated: 0 })
    expect((await a.post('/api/me/claim', { app: 'nope' })).status).toBe(400)
  })
})

describe('/api/me prefs and export', () => {
  it('stores only whitelisted preferences', async () => {
    const { a } = await signedIn()
    expect(await (await a.get('/api/me/prefs')).json()).toEqual({ prefs: null, updatedAt: null })
    await a.put('/api/me/prefs', { name: 'Ada', 'speak.mode': 'script', keys: '{"fal":"x"}', ownerToken: 't' })
    const got = await (await a.get('/api/me/prefs')).json()
    expect(got.prefs).toEqual({ name: 'Ada', 'speak.mode': 'script' })
  })

  it('exports everything the account holds', async () => {
    const { a } = await signedIn('ada@example.com', { studyLlm: okLlm })
    await a.put('/api/me/study/packs/pack-1', local())
    await a.post('/api/sessions', session)
    await a.put('/api/me/prefs', { name: 'Ada' })
    const pub = await (await a.post('/api/packs', { pack: sample.pack, author: 'Ada' }, { 'x-anthropic-key': 'sk' })).json()
    const ch = await (await a.post('/api/challenges', { exercise: 'squat', target: 5, name: 'Ada' })).json()
    const res = await a.get('/api/me/export')
    expect(res.headers.get('content-disposition')).toMatch(/attachment/)
    const out = await res.json()
    expect(out.user.email).toBe('ada@example.com')
    expect(out.study.packs[0].pages).toEqual(sample.pages)
    expect(out.study.cards).toHaveLength(sample.pack.items.length)
    expect(out.sessions).toHaveLength(1)
    expect(out.sessions[0].clientId).toBeUndefined()
    expect(out.prefs).toEqual({ name: 'Ada' })
    expect(out.published.packs.map((p: { slug: string }) => p.slug)).toEqual([pub.slug])
    expect(out.published.challenges.map((p: { slug: string }) => p.slug)).toEqual([ch.slug])
  })
})

describe('identity on shared routes', () => {
  it('counts a signed-in person’s quiz attempt once across browsers', async () => {
    const { app } = setupAccounts()
    const a = browser(app)
    await a.signUp('ada@example.com')
    const b = browser(app)
    await b.signIn('ada@example.com')
    const slug = 'photosynthesis-basics'
    const r1 = await (await a.post(`/api/packs/${slug}/attempts`, { name: 'Ada', answers: {}, durationMs: 1000 })).json()
    const r2 = await (await b.post(`/api/packs/${slug}/attempts`, { name: 'Ada', answers: {}, durationMs: 1000 })).json()
    expect(r1.firstAttempt).toBe(true)
    expect(r2.firstAttempt).toBe(false)
    const view = await (await b.get(`/api/packs/${slug}`)).json()
    expect(view.attempts).toBe(1)
    expect(view.you).toMatchObject({ name: 'Ada' })
    // A guest is still one per browser.
    const guest = await (await browser(app).post(`/api/packs/${slug}/attempts`, { name: 'Guest', answers: {}, durationMs: 1000 })).json()
    expect(guest.firstAttempt).toBe(true)
  })

  it('lets a voice recorded in one browser speak in another for the same person only', async () => {
    const { app } = setupAccounts({}, { providerFor: () => fakeProvider })
    const keyed = { 'x-fal-key': 'k' }
    const a = browser(app)
    await a.signUp('ada@example.com')
    const form = new FormData()
    form.set('text', CONSENT_LINE)
    form.set('audio', new Blob([new Uint8Array(20_000)], { type: 'audio/wav' }), 'r.wav')
    const { id } = await (await a.post('/api/voices', form, keyed)).json()
    const b = browser(app)
    await b.signIn('ada@example.com')
    const spoken = await b.post('/api/voice/speak', { voiceId: id, text: 'hi' }, keyed)
    expect(spoken.status).toBe(200)
    expect(await spoken.text()).toBe('wav:hi')
    const bob = browser(app)
    await bob.signUp('bob@example.com')
    expect((await bob.post('/api/voice/speak', { voiceId: id, text: 'hi' }, keyed)).status).toBe(404)
    expect((await browser(app).post('/api/voice/speak', { voiceId: id, text: 'hi' }, keyed)).status).toBe(404)
  })

  it('splits coach history between a guest browser and the account', async () => {
    const { app } = setupAccounts()
    const a = browser(app)
    await a.post('/api/sessions', session)
    const b = browser(app)
    await b.signUp('ada@example.com')
    await b.post('/api/sessions', { ...session, value: 30 })
    const other = browser(app)
    await other.signIn('ada@example.com')
    expect((await (await other.get('/api/sessions')).json()).sessions.map((s: { value: number }) => s.value)).toEqual([30])
    expect((await (await a.get('/api/sessions')).json()).sessions.map((s: { value: number }) => s.value)).toEqual([12])
  })

  it('records who published a ritual', async () => {
    const { app, db } = setupAccounts()
    const a = browser(app)
    const { user } = await a.signUp('ada@example.com')
    const graph = { version: 1, nodes: [{ id: 'a', type: 'input.camera', params: {}, position: { x: 0, y: 0 } }], edges: [] }
    const { slug } = await (await a.post('/api/rituals', { title: 'Mine', graph })).json()
    const row = db.query.rituals.findFirst({ where: (r, { eq }) => eq(r.slug, slug) }).sync()
    expect(row!.userId).toBe(user.id)
  })
})

describe('deleting an account', () => {
  it('removes everything the person owns and leaves published links up without an author', async () => {
    const { a, db, userId } = await signedIn('ada@example.com', { studyLlm: okLlm })
    await a.put('/api/me/study/packs/pack-1', local())
    const card = (await (await a.get('/api/me/study')).json()).cards[0]
    const r = review(card, 3, T)
    await a.post('/api/me/study/reviews', { card: r.card, entry: logOf(r) })
    await a.post('/api/sessions', session)
    await a.put('/api/me/prefs', { name: 'Ada' })
    const form = new FormData()
    form.set('text', CONSENT_LINE)
    form.set('audio', new Blob([new Uint8Array(20_000)], { type: 'audio/wav' }), 'r.wav')
    await a.post('/api/voices', form)
    const { slug } = await (await a.post('/api/packs', { pack: sample.pack, author: 'Ada' }, { 'x-anthropic-key': 'sk' })).json()
    await a.post('/api/challenges', { exercise: 'squat', target: 5, name: 'Ada' })

    const res = await a.post('/api/auth/delete-user', { password: 'correct horse battery' })
    expect(res.status).toBe(200)

    for (const t of [studyPacks, studyCards, studyReviews, userPrefs]) expect(db.select().from(t).all()).toEqual([])
    expect(db.select().from(sessions).all()).toEqual([])
    expect(db.select().from(voices).all()).toEqual([])
    expect(db.select().from(authUser).where(eq(authUser.id, userId)).all()).toEqual([])
    const pub = db.select().from(packs).where(eq(packs.slug, slug)).get()
    expect(pub).toBeTruthy()
    expect(pub!.userId).toBeNull()
    expect(db.select().from(challenges).get()!.userId).toBeNull()
    expect((await a.signIn('ada@example.com')).status).toBe(401)
    expect((await (await a.get('/api/me')).json()).user).toBeNull()
  })

  it('signs out another device whose cached session outlived the account', async () => {
    const { app, a } = await signedIn()
    const b = browser(app)
    await b.signIn('ada@example.com')
    expect((await (await b.get('/api/me')).json()).user).toBeTruthy()
    expect((await a.post('/api/auth/delete-user', { password: 'correct horse battery' })).status).toBe(200)
    const res = await b.put('/api/me/study/packs/pack-1', local())
    expect(res.status).toBe(401)
    expect((await res.json()).code).toBe('signed-out')
  })
})
