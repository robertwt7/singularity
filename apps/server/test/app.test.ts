import { describe, expect, it } from 'vitest'
import { CONSENT_LINE } from '@singularity/core'
import { createApp } from '../src/app'
import { loadConfig } from '../src/config'
import { openDb } from '../src/db'
import type { Provider } from '../src/providers/types'

const fakeProvider: Provider = {
  image: async (req) => ({ bytes: new TextEncoder().encode(`img:${req.prompt}:${req.image ? 'i2i' : 't2i'}`), contentType: 'image/jpeg' }),
  stt: async () => 'hello world',
  speak: async (req) => ({ bytes: new TextEncoder().encode(`wav:${req.text}:${req.refText.length}`), contentType: 'audio/wav' }),
}

function setup(env: Record<string, string> = {}) {
  const config = loadConfig({ DATABASE_PATH: ':memory:', ...env } as NodeJS.ProcessEnv)
  const db = openDb(':memory:')
  const { app } = createApp({ config, db, providerFor: () => fakeProvider })
  return { app, db }
}

const graph = { version: 1, nodes: [{ id: 'a', type: 'input.camera', params: {}, position: { x: 0, y: 0 } }], edges: [] }
const json = (body: unknown, headers: Record<string, string> = {}) => ({ method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', ...headers } })

describe('rituals', () => {
  it('seeds the built-in rituals as featured', async () => {
    const { app } = setup()
    const res = await app.request('/api/rituals?featured=1')
    const body = await res.json()
    expect(body.rituals.map((r: { slug: string }) => r.slug)).toEqual(expect.arrayContaining(['particle-mirror', 'dreamwalk', 'echo', 'oracle-eye']))
  })

  it('round-trips a saved ritual with its thumbnail', async () => {
    const { app } = setup()
    const png = 'data:image/png;base64,' + Buffer.from('fake-png-bytes').toString('base64')
    const created = await app.request('/api/rituals', json({ title: 'Mine', graph, thumbnail: png }))
    expect(created.status).toBe(201)
    const { slug } = await created.json()
    const got = await (await app.request(`/api/rituals/${slug}`)).json()
    expect(got).toMatchObject({ slug, title: 'Mine', graph, thumbnail: `/api/rituals/${slug}/thumbnail` })
    const thumb = await app.request(`/api/rituals/${slug}/thumbnail`)
    expect(thumb.headers.get('content-type')).toBe('image/png')
    expect(Buffer.from(await thumb.arrayBuffer()).toString()).toBe('fake-png-bytes')
  })

  it('counts views', async () => {
    const { app } = setup()
    await app.request('/api/rituals/echo')
    const got = await (await app.request('/api/rituals/echo')).json()
    expect(got.views).toBe(2)
  })

  it('rejects malformed graphs', async () => {
    const { app } = setup()
    const res = await app.request('/api/rituals', json({ title: 'Bad', graph: { version: 2, nodes: [] } }))
    expect(res.status).toBe(400)
  })

  it('forks with a parent link', async () => {
    const { app } = setup()
    const res = await app.request('/api/rituals/echo/fork', { method: 'POST' })
    const { slug } = await res.json()
    const got = await (await app.request(`/api/rituals/${slug}`)).json()
    expect(got.parent).toBe('echo')
    expect(got.title).toBe('Echo (remix)')
  })
})

describe('capabilities and gating', () => {
  it('reports nothing available with no providers configured', async () => {
    const { app } = setup({ GPU_URL: '', FAL_KEY: '' })
    const caps = await (await app.request('/api/capabilities')).json()
    expect(caps).toMatchObject({ image: null, voice: null, stt: null, llm: null, owner: true, gated: false })
  })

  it('uses a visitor-supplied fal key', async () => {
    const { app } = setup()
    const caps = await (await app.request('/api/capabilities', { headers: { 'x-fal-key': 'visitor' } })).json()
    expect(caps.image).toBe('fal')
  })

  it('hides server keys from non-owners when OWNER_TOKEN is set', async () => {
    const { app } = setup({ OWNER_TOKEN: 'secret', FAL_KEY: 'server-key', ANTHROPIC_API_KEY: 'sk' })
    const anon = await (await app.request('/api/capabilities')).json()
    expect(anon).toMatchObject({ owner: false, gated: true, image: null, llm: null })
    const owner = await (await app.request('/api/capabilities', { headers: { 'x-owner-token': 'secret' } })).json()
    expect(owner).toMatchObject({ owner: true, image: 'fal', llm: 'anthropic' })
  })

  it('returns 402 needs-key for generation without a provider', async () => {
    const { app } = setup()
    const res = await app.request('/api/gen/image', { method: 'POST', body: new FormData() })
    expect(res.status).toBe(402)
    expect((await res.json()).code).toBe('needs-key')
  })
})

describe('generation routes', () => {
  const keyed = { 'x-fal-key': 'k', 'x-client-id': 'client-1' }

  it('generates an image from a frame', async () => {
    const { app } = setup()
    const form = new FormData()
    form.set('prompt', 'neon')
    form.set('image', new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }), 'f.jpg')
    const res = await app.request('/api/gen/image', { method: 'POST', body: form, headers: keyed })
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('img:neon:i2i')
  })

  it('transcribes audio', async () => {
    const { app } = setup()
    const res = await app.request('/api/stt', { method: 'POST', body: new Uint8Array([1, 2, 3]), headers: { ...keyed, 'content-type': 'audio/webm' } })
    expect(await res.json()).toEqual({ text: 'hello world' })
  })

  it('only clones a voice recorded with the consent line, and only for its owner', async () => {
    const { app } = setup()
    const bad = new FormData()
    bad.set('text', 'some other words')
    bad.set('audio', new Blob([new Uint8Array(20_000)], { type: 'audio/wav' }), 'r.wav')
    expect((await app.request('/api/voices', { method: 'POST', body: bad, headers: keyed })).status).toBe(400)

    const good = new FormData()
    good.set('text', CONSENT_LINE)
    good.set('audio', new Blob([new Uint8Array(20_000)], { type: 'audio/wav' }), 'r.wav')
    const created = await app.request('/api/voices', { method: 'POST', body: good, headers: keyed })
    expect(created.status).toBe(201)
    const { id } = await created.json()

    const spoken = await app.request('/api/voice/speak', json({ voiceId: id, text: 'hi' }, keyed))
    expect(await spoken.text()).toBe(`wav:hi:${CONSENT_LINE.length}`)

    const stranger = await app.request('/api/voice/speak', json({ voiceId: id, text: 'hi' }, { ...keyed, 'x-client-id': 'someone-else' }))
    expect(stranger.status).toBe(404)
  })

  it('requires an Anthropic key for the LLM route', async () => {
    const { app } = setup()
    const res = await app.request('/api/llm', json({ prompt: 'hi' }))
    expect(res.status).toBe(402)
  })
})
