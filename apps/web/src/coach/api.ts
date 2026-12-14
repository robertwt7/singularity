import { engine } from '../engine/engine'
import { getPref, setPref } from '../lib/prefs'

export type SessionKind = 'reps' | 'speech' | 'pulse' | 'desk' | 'translate' | 'hands' | 'study'

export interface Session {
  id: number
  kind: SessionKind
  detail: string
  value: number
  score: number | null
  durationMs: number
  data: Record<string, unknown> | null
  createdAt: number
}

export interface Challenge {
  slug: string
  exercise: string
  target: number
  name: string
  attempts: { name: string; count: number; formScore: number | null; beat: boolean; createdAt: number }[]
}

const json = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

export async function listSessions(kind: SessionKind): Promise<Session[]> {
  const res = await engine.services.api.fetch(`/api/sessions?kind=${kind}`).catch(() => null)
  return res?.ok ? ((await res.json()).sessions as Session[]) : []
}

export async function saveSession(s: Omit<Session, 'id' | 'createdAt'>) {
  const res = await engine.services.api.fetch('/api/sessions', json(s)).catch(() => null)
  return !!res?.ok
}

export async function getChallenge(slug: string): Promise<Challenge | null> {
  const res = await engine.services.api.fetch(`/api/challenges/${slug}`).catch(() => null)
  return res?.ok ? ((await res.json()) as Challenge) : null
}

export async function createChallenge(body: { exercise: string; target: number; name: string }): Promise<string | null> {
  const res = await engine.services.api.fetch('/api/challenges', json(body)).catch(() => null)
  return res?.ok ? ((await res.json()) as { slug: string }).slug : null
}

export async function postAttempt(slug: string, body: { name: string; count: number; formScore: number | null }) {
  const res = await engine.services.api.fetch(`/api/challenges/${slug}/attempts`, json(body)).catch(() => null)
  return !!res?.ok
}

const NAME_KEY = 'name'
export const savedName = () => getPref(NAME_KEY) ?? ''
export const rememberName = (name: string) => setPref(NAME_KEY, name.trim())

const day = (t: number) => {
  const d = new Date(t)
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000
}

/** Consecutive days with at least one session, ending today (or yesterday, so it survives until you train). */
export function streak(sessions: Pick<Session, 'createdAt'>[], now = Date.now()) {
  const days = new Set(sessions.map((s) => day(s.createdAt)))
  let d = day(now)
  if (!days.has(d)) d -= 1
  let n = 0
  while (days.has(d)) {
    n++
    d--
  }
  return n
}

export const best = (sessions: Session[], detail?: string) =>
  sessions.filter((s) => detail === undefined || s.detail === detail).reduce((m, s) => Math.max(m, s.value), 0)

/** Streams a Claude reply through the server; returns the full text, or null when no key is available. */
export async function askClaude(prompt: string, system: string, onText: (text: string) => void): Promise<string | null> {
  const res = await engine.services.api
    .fetch('/api/llm', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, system }) })
    .catch(() => null)
  if (!res || res.status === 402 || !res.ok || !res.body) return null
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let text = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    text += value
    onText(text)
  }
  return text
}
