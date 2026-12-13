import { describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import { loadConfig } from '../src/config'
import { openDb } from '../src/db'

function setup() {
  const config = loadConfig({ DATABASE_PATH: ':memory:' } as NodeJS.ProcessEnv)
  const { app } = createApp({ config, db: openDb(':memory:') })
  return app
}

const post = (body: unknown, client = 'browser-a') => ({
  method: 'POST',
  body: JSON.stringify(body),
  headers: { 'content-type': 'application/json', 'x-client-id': client },
})
const get = (client = 'browser-a') => ({ headers: { 'x-client-id': client } })

const pushups = { kind: 'reps', detail: 'pushup', value: 21, score: 88, durationMs: 60_000, data: { cues: { lower: 2 } } }

describe('sessions', () => {
  it('saves a session and lists it back for the same browser only', async () => {
    const app = setup()
    expect((await app.request('/api/sessions', post(pushups))).status).toBe(201)
    const mine = await (await app.request('/api/sessions?kind=reps', get())).json()
    expect(mine.sessions).toHaveLength(1)
    expect(mine.sessions[0]).toMatchObject({ kind: 'reps', detail: 'pushup', value: 21, score: 88, data: { cues: { lower: 2 } } })
    const theirs = await (await app.request('/api/sessions?kind=reps', get('browser-b'))).json()
    expect(theirs.sessions).toHaveLength(0)
  })

  it('requires a client id and a known kind', async () => {
    const app = setup()
    expect((await app.request('/api/sessions', { ...post(pushups), headers: { 'content-type': 'application/json' } })).status).toBe(400)
    expect((await app.request('/api/sessions', post({ ...pushups, kind: 'yoga' }))).status).toBe(400)
  })
})

describe('challenges', () => {
  it('creates a challenge, records attempts and ranks the leaderboard', async () => {
    const app = setup()
    const created = await app.request('/api/challenges', post({ exercise: 'pushup', target: 42, name: 'Robert' }))
    expect(created.status).toBe(201)
    const { slug } = await created.json()

    await app.request(`/api/challenges/${slug}/attempts`, post({ name: 'Sam', count: 30, formScore: 90 }, 'b'))
    await app.request(`/api/challenges/${slug}/attempts`, post({ name: 'Ada', count: 50, formScore: 70 }, 'c'))

    const got = await (await app.request(`/api/challenges/${slug}`)).json()
    expect(got).toMatchObject({ slug, exercise: 'pushup', target: 42, name: 'Robert' })
    expect(got.attempts.map((a: { name: string }) => a.name)).toEqual(['Ada', 'Sam'])
    expect(got.attempts[0]).toMatchObject({ count: 50, beat: true })
    expect(got.attempts[1]).toMatchObject({ count: 30, beat: false })
  })

  it('rejects unknown exercises, empty names and attempts on missing challenges', async () => {
    const app = setup()
    expect((await app.request('/api/challenges', post({ exercise: 'burpee', target: 10, name: 'X' }))).status).toBe(400)
    expect((await app.request('/api/challenges', post({ exercise: 'squat', target: 10, name: '  ' }))).status).toBe(400)
    expect((await app.request('/api/challenges/nope/attempts', post({ name: 'X', count: 1 }))).status).toBe(404)
    expect((await app.request('/api/challenges/nope')).status).toBe(404)
  })
})
