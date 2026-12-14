import { describe, expect, it } from 'vitest'
import { SAMPLE_PACKS, type DraftItem, type Pack } from '@singularity/nodes/study'
import { createApp } from '../src/app'
import { loadConfig } from '../src/config'
import { openDb, packAttempts } from '../src/db'
import { prunePackAttempts, ATTEMPT_RETENTION_MS } from '../src/routes/packs'
import type { StudyLlm } from '../src/study/llm'

const SOURCE = [{ page: 1, text: 'Water boils at one hundred degrees Celsius at sea level. Ice melts at zero degrees Celsius.' }]

const draft = (over: Partial<DraftItem>): DraftItem => ({
  type: 'card',
  page: 1,
  quote: 'Water boils at one hundred degrees Celsius',
  prompt: 'At what temperature does water boil at sea level?',
  answer: '100 °C',
  accept: [],
  explanation: 'At sea level water boils at 100 °C.',
  hints: ['Hot', 'Three digits'],
  bloom: 'remember',
  options: [],
  rubric: [],
  confusedWithIndex: -1,
  ...over,
})

function fakeLlm(over: Partial<StudyLlm> = {}): StudyLlm & { calls: string[] } {
  const calls: string[] = []
  return {
    model: 'fake-model',
    calls,
    async generate(key) {
      calls.push(`generate:${key}`)
      return { title: 'Water', items: [draft({}), draft({ quote: 'Water freezes into dragons' }), draft({ page: 9 })] }
    },
    async transcribe(key, images) {
      calls.push(`transcribe:${images.length}`)
      return images.map((_, i) => `photo ${i + 1} text`)
    },
    async grade(_key, input) {
      return { verdict: 'partial', met: input.rubric.map((_, i) => i === 0), missing: 'second idea', feedback: 'Close.' }
    },
    async moderate(_key, text) {
      calls.push('moderate')
      return text.includes('FORBIDDEN') ? { ok: false, reason: 'Not suitable to share.' } : { ok: true, reason: '' }
    },
    ...over,
  }
}

function setup(env: Record<string, string> = {}, llm = fakeLlm()) {
  const config = loadConfig({ DATABASE_PATH: ':memory:', ...env } as NodeJS.ProcessEnv)
  const db = openDb(':memory:')
  const { app } = createApp({ config, db, studyLlm: llm })
  return { app, db, llm }
}

const KEY = { 'x-anthropic-key': 'sk-test' }
const req = (method: string, body?: unknown, headers: Record<string, string> = {}, client = 'browser-a', ip = '10.0.0.1'): RequestInit => ({
  method,
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  headers: { 'content-type': 'application/json', 'x-client-id': client, 'x-forwarded-for': ip, ...headers },
})

const userPack = (over: Partial<Pack> = {}): Pack => ({ ...SAMPLE_PACKS[1].pack, generator: { model: 'claude-haiku-5-5', at: 1 }, source: { kind: 'text', name: 'notes', pages: 2 }, ...over })

describe('study generation', () => {
  it('needs a key', async () => {
    const { app, llm } = setup()
    const res = await app.request('/api/study/generate', req('POST', { pages: SOURCE }))
    expect(res.status).toBe(402)
    expect((await res.json()).code).toBe('needs-key')
    expect(llm.calls).toEqual([])
  })

  it('returns only items whose quotes are on their cited page, and counts the rest', async () => {
    const { app } = setup()
    const res = await app.request('/api/study/generate', req('POST', { pages: SOURCE, count: 6 }, KEY))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.items).toHaveLength(1)
    expect(body.items[0]).toMatchObject({ id: 'i1', page: 1, quote: 'Water boils at one hundred degrees Celsius' })
    expect(body.dropped).toEqual({ page: 1, quote: 1, giveaway: 0, invalid: 0 })
    expect(body.model).toBe('fake-model')
  })

  it('uses the server key only for the owner', async () => {
    const { app } = setup({ ANTHROPIC_API_KEY: 'sk-owner', OWNER_TOKEN: 'secret' })
    expect((await app.request('/api/study/generate', req('POST', { pages: SOURCE }))).status).toBe(402)
    expect((await app.request('/api/study/generate', req('POST', { pages: SOURCE }, { 'x-owner-token': 'secret' }))).status).toBe(200)
  })

  it('rejects oversized material and tells the learner when nothing survives', async () => {
    const { app } = setup({}, fakeLlm({ generate: async () => ({ title: 'x', items: [draft({ quote: 'nope nope nope nope' })] }) }))
    const big = [{ page: 1, text: 'x'.repeat(39_000) }, { page: 2, text: 'x'.repeat(39_000) }, { page: 3, text: 'x'.repeat(39_000) }, { page: 4, text: 'x'.repeat(39_000) }]
    expect((await app.request('/api/study/generate', req('POST', { pages: big }, KEY))).status).toBe(400)
    expect((await app.request('/api/study/generate', req('POST', { pages: SOURCE }, KEY))).status).toBe(422)
  })

  it('maps model errors to statuses', async () => {
    const { StudyError } = await import('../src/study/llm')
    const { app } = setup({}, fakeLlm({ generate: async () => Promise.reject(new StudyError('bad key', 401, 'bad-key')) }))
    const res = await app.request('/api/study/generate', req('POST', { pages: SOURCE }, KEY))
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'bad key', code: 'bad-key' })
  })

  it('transcribes photos and grades short answers', async () => {
    const { app } = setup()
    const png = 'data:image/png;base64,iVBORw0KGgo='
    const t = await app.request('/api/study/transcribe', req('POST', { images: [png, png] }, KEY))
    expect(await t.json()).toMatchObject({ pages: [{ page: 1, text: 'photo 1 text' }, { page: 2, text: 'photo 2 text' }] })
    expect((await app.request('/api/study/transcribe', req('POST', { images: ['data:text/html;base64,AAAA'] }, KEY))).status).toBe(400)
    const g = await app.request('/api/study/grade', req('POST', { prompt: 'Why?', answer: 'Because.', rubric: ['a', 'b'], quote: 'q', response: 'my answer' }, KEY))
    expect(await g.json()).toMatchObject({ verdict: 'partial', met: [true, false] })
  })
})

describe('shared packs', () => {
  it('seeds the sample packs and serves them without answers or a key', async () => {
    const { app } = setup()
    const res = await app.request('/api/packs/photosynthesis-basics', req('GET'))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.featured).toBe(true)
    expect(body.pack.items.length).toBeGreaterThan(0)
    const json = JSON.stringify(body)
    expect(json).not.toContain('"correct"')
    expect(json).not.toContain('"explanation"')
    expect(json).not.toContain('"quote"')
  })

  it('publishing needs a key, passes moderation and validates the pack and author', async () => {
    const { app, llm } = setup()
    expect((await app.request('/api/packs', req('POST', { pack: userPack(), author: 'Blue Otter 42' }))).status).toBe(402)
    expect((await app.request('/api/packs', req('POST', { pack: userPack(), author: 'me@x.com' }, KEY))).status).toBe(400)
    expect((await app.request('/api/packs', req('POST', { pack: { ...userPack(), aiGenerated: false }, author: '' }, KEY))).status).toBe(400)
    const blocked = await app.request('/api/packs', req('POST', { pack: userPack({ title: 'FORBIDDEN facts' }), author: '' }, KEY))
    expect(blocked.status).toBe(422)
    expect((await blocked.json()).code).toBe('moderated')
    const ok = await app.request('/api/packs', req('POST', { pack: userPack(), author: 'Blue Otter 42' }, KEY))
    expect(ok.status).toBe(201)
    const { slug } = await ok.json()
    expect(slug).toMatch(/^[a-z0-9]{10}$/)
    expect(llm.calls.filter((c) => c === 'moderate')).toHaveLength(2)
    expect((await (await app.request(`/api/packs/${slug}`, req('GET'))).json()).author).toBe('Blue Otter 42')
  })

  it('scores attempts on the server, counts only the first per browser, and reveals answers after', async () => {
    const { app } = setup()
    const slug = 'photosynthesis-basics'
    const answers = { p1: 'Chlorophyll reflects green light', p2: 'stomata', p4: 'The thylakoid membranes', p5: 'stroma', p7: 'Only at night, in the dark' }
    const first = await app.request(`/api/packs/${slug}/attempts`, req('POST', { name: 'Blue Otter 42', answers, durationMs: 60_000 }))
    expect(first.status).toBe(201)
    const r1 = await first.json()
    expect(r1).toMatchObject({ correct: 4, total: 5, score: 80, firstAttempt: true, boardScore: 80, rank: 1 })
    expect(r1.pack.items.find((i: { id: string }) => i.id === 'p1').options.some((o: { correct: boolean }) => o.correct)).toBe(true)
    expect(r1.perItem.find((p: { id: string }) => p.id === 'p7')).toMatchObject({ correct: false, why: expect.any(String) })

    const retry = await (await app.request(`/api/packs/${slug}/attempts`, req('POST', { name: 'Blue Otter 42', answers: { ...answers, p7: 'All the time, day and night' }, durationMs: 30_000 }))).json()
    expect(retry).toMatchObject({ score: 100, firstAttempt: false, boardScore: 80 })

    await app.request(`/api/packs/${slug}/attempts`, req('POST', { name: 'Swift Fox 10', answers: { ...answers, p7: 'All the time, day and night' }, durationMs: 90_000 }, {}, 'browser-b'))
    const board = await (await app.request(`/api/packs/${slug}`, req('GET'))).json()
    expect(board.board.map((a: { name: string; score: number }) => [a.name, a.score])).toEqual([
      ['Swift Fox 10', 100],
      ['Blue Otter 42', 80],
    ])
    expect(board.attempts).toBe(2)
    expect(board.mastery).toBe(90)
    expect(board.you).toMatchObject({ name: 'Blue Otter 42', score: 80, rank: 2 })
    expect(JSON.stringify(board)).not.toContain('browser-')
  })

  it('refuses unsafe nicknames on the board', async () => {
    const { app } = setup()
    const res = await app.request('/api/packs/photosynthesis-basics/attempts', req('POST', { name: 'call 555 123 4567', answers: {}, durationMs: 1 }))
    expect(res.status).toBe(400)
    expect((await res.json()).code).toBe('bad-name')
  })

  it('lets a class of 30 behind one school IP submit at once', async () => {
    const { app } = setup()
    const results = await Promise.all(
      Array.from({ length: 30 }, (_, i) =>
        app.request('/api/packs/photosynthesis-basics/attempts', req('POST', { name: `Student ${i}`, answers: {}, durationMs: 1000 }, {}, `kid-${i}`, '203.0.113.7')),
      ),
    )
    expect(results.map((r) => r.status).filter((s) => s !== 201)).toEqual([])
  })

  it('still limits one browser hammering the board', async () => {
    const { app } = setup()
    const statuses: number[] = []
    for (let i = 0; i < 15; i++) statuses.push((await app.request('/api/packs/photosynthesis-basics/attempts', req('POST', { name: 'Spammy', answers: {}, durationMs: 1 }))).status)
    expect(statuses).toContain(429)
  })

  it('hides a question after three different browsers report it', async () => {
    const { app } = setup()
    const slug = 'photosynthesis-basics'
    const ids = async () => (await (await app.request(`/api/packs/${slug}`, req('GET'))).json()).pack.items.map((i: { id: string }) => i.id)
    expect(await ids()).toContain('p2')
    for (const client of ['a', 'a', 'b']) await app.request(`/api/packs/${slug}/flags`, req('POST', { itemId: 'p2', reason: 'wrong-answer' }, {}, client))
    expect(await ids()).toContain('p2')
    await app.request(`/api/packs/${slug}/flags`, req('POST', { itemId: 'p2', reason: 'unclear' }, {}, 'c'))
    expect(await ids()).not.toContain('p2')
    expect((await app.request(`/api/packs/${slug}/flags`, req('POST', { itemId: 'nope', reason: 'other' }, {}, 'd'))).status).toBe(404)
    // Hidden items no longer count towards the score either.
    const r = await (await app.request(`/api/packs/${slug}/attempts`, req('POST', { name: 'Kid', answers: {}, durationMs: 1 }, {}, 'e'))).json()
    expect(r.perItem.some((p: { id: string }) => p.id === 'p2')).toBe(false)
  })

  it('prunes leaderboard entries after the retention window', async () => {
    const { app, db } = setup()
    await app.request('/api/packs/photosynthesis-basics/attempts', req('POST', { name: 'Old', answers: {}, durationMs: 1 }))
    expect(prunePackAttempts(db, Date.now() + ATTEMPT_RETENTION_MS - 60_000)).toBe(0)
    expect(prunePackAttempts(db, Date.now() + ATTEMPT_RETENTION_MS + 60_000)).toBe(1)
    expect(db.select().from(packAttempts).all()).toHaveLength(0)
  })

  it('404s an unknown pack', async () => {
    const { app } = setup()
    expect((await app.request('/api/packs/nope', req('GET'))).status).toBe(404)
  })
})

describe('study sessions', () => {
  it('accepts a study session in history', async () => {
    const { app } = setup()
    const res = await app.request('/api/sessions', req('POST', { kind: 'study', detail: 'Photosynthesis basics', value: 6, score: 75, durationMs: 120_000 }))
    expect(res.status).toBe(201)
  })
})
