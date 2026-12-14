import { describe, expect, it } from 'vitest'
import { browser, setupAccounts } from './accounts'

describe('accounts', () => {
  it('signs up with email and password and sets a session cookie', async () => {
    const { app } = setupAccounts()
    const a = browser(app)
    const res = await a.request('POST', '/api/auth/sign-up/email', { email: 'ada@example.com', password: 'correct horse battery', name: 'Ada' })
    expect(res.status).toBe(200)
    expect(res.headers.getSetCookie().some((c) => c.startsWith('singularity.session_token='))).toBe(true)
  })

  it('GET /api/me returns the user with the cookie and null without it', async () => {
    const { app } = setupAccounts()
    const a = browser(app)
    await a.signUp('ada@example.com')
    const me = await (await a.get('/api/me')).json()
    expect(me.user).toMatchObject({ name: 'Ada', email: 'ada@example.com', emailVerified: false })
    expect(me.user.id).toBeTruthy()
    const anon = await (await browser(app).get('/api/me')).json()
    expect(anon).toEqual({ user: null })
  })

  it('refuses a short password and a second account on the same email', async () => {
    const { app } = setupAccounts()
    const a = browser(app)
    const short = await a.request('POST', '/api/auth/sign-up/email', { email: 'x@example.com', password: 'short', name: 'X' })
    expect(short.status).toBe(400)
    await a.signUp('ada@example.com')
    const again = await browser(app).request('POST', '/api/auth/sign-up/email', { email: 'ada@example.com', password: 'another long password', name: 'Ada 2' })
    expect(again.status).toBeGreaterThanOrEqual(400)
  })

  it('rejects a wrong password and accepts the right one', async () => {
    const { app } = setupAccounts()
    await browser(app).signUp('ada@example.com')
    const b = browser(app)
    const wrong = await b.signIn('ada@example.com', 'not the password at all')
    expect(wrong.status).toBe(401)
    const right = await b.signIn('ada@example.com')
    expect(right.status).toBe(200)
    expect((await (await b.get('/api/me')).json()).user.email).toBe('ada@example.com')
  })

  it('signs out', async () => {
    const { app } = setupAccounts()
    const a = browser(app)
    await a.signUp('ada@example.com')
    const out = await a.post('/api/auth/sign-out')
    expect(out.status).toBe(200)
    expect((await (await a.get('/api/me')).json()).user).toBeNull()
  })

  it('resets a password with an emailed link, once', async () => {
    const { app, mailer } = setupAccounts()
    await browser(app).signUp('ada@example.com')
    const b = browser(app)
    const ask = await b.post('/api/auth/request-password-reset', { email: 'ada@example.com', redirectTo: '/app/reset-password' })
    expect(ask.status).toBe(200)
    // Unknown emails get the same answer, and no mail.
    const unknown = await b.post('/api/auth/request-password-reset', { email: 'nobody@example.com', redirectTo: '/app/reset-password' })
    expect(unknown.status).toBe(200)
    await new Promise((r) => setTimeout(r, 10))
    expect(mailer.sent).toHaveLength(1)
    expect(mailer.sent[0].to).toBe('ada@example.com')
    const link = new URL(mailer.sent[0].link)
    expect(link.pathname).toMatch(/^\/api\/auth\/reset-password\//)
    const token = link.pathname.split('/').pop()!
    const reset = await b.post('/api/auth/reset-password', { token, newPassword: 'a brand new password' })
    expect(reset.status).toBe(200)
    expect((await b.signIn('ada@example.com')).status).toBe(401)
    expect((await b.signIn('ada@example.com', 'a brand new password')).status).toBe(200)
    const reused = await b.post('/api/auth/reset-password', { token, newPassword: 'yet another password' })
    expect(reused.status).toBe(400)
  })

  it('reports which sign-in methods are configured', async () => {
    const off = await (await setupAccounts().app.request('/api/capabilities')).json()
    expect(off.auth).toEqual({ email: true, google: false })
    const on = await (await setupAccounts({ GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' }).app.request('/api/capabilities')).json()
    expect(on.auth).toEqual({ email: true, google: true })
  })

  it('refuses cross-site writes to /api/me', async () => {
    const { app } = setupAccounts()
    const a = browser(app)
    await a.signUp('ada@example.com')
    const evil = await a.put('/api/me/prefs', { name: 'pwned' }, { origin: 'https://evil.example' })
    expect(evil.status).toBe(403)
    const ours = await a.put('/api/me/prefs', { name: 'Ada' })
    expect(ours.status).toBe(200)
  })

  it('needs a session for /api/me routes', async () => {
    const { app } = setupAccounts()
    const anon = browser(app)
    for (const [m, p] of [
      ['GET', '/api/me/study'],
      ['GET', '/api/me/study/packs/x'],
      ['PUT', '/api/me/study/packs/x'],
      ['DELETE', '/api/me/study/packs/x'],
      ['POST', '/api/me/study/reviews'],
      ['POST', '/api/me/claim'],
      ['GET', '/api/me/prefs'],
      ['PUT', '/api/me/prefs'],
      ['GET', '/api/me/export'],
    ] as const) {
      const res = await anon.request(m, p, m === 'GET' ? undefined : {})
      expect(res.status, `${m} ${p}`).toBe(401)
      expect((await res.json()).code).toBe('signed-out')
    }
  })
})
