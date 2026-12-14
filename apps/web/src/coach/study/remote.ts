import type { LocalPack, LogEntry, SrsCard, StudyExport } from '@singularity/nodes/study'
import { engine } from '../../engine/engine'
import { sessionLost } from '../../lib/auth'

/**
 * A signed-in learner's Study state, kept in their account (/api/me/study). The server is the
 * source of truth: nothing is cached in IndexedDB, and a failed request is an error, never a
 * silent local write. Same functions as `./local`; `./store` picks one.
 */

/** A pack from the list: its source pages are left out (they can be large) and fetched by `getPack`. */
export type ListedPack = LocalPack & { hasPages?: boolean }

export class AccountUnreachable extends Error {
  constructor() {
    super('Couldn’t reach your account. Check your connection.')
  }
}

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await engine.services.api.fetch(path, init).catch(() => null)
  if (!res) throw new AccountUnreachable()
  if (res.status === 401) {
    sessionLost()
    throw new Error('You were signed out. Sign in again to reach your account.')
  }
  return res
}

async function ok(res: Response) {
  if (res.ok) return res
  const body = (await res.json().catch(() => null)) as { error?: string } | null
  throw new Error(body?.error ?? (res.status >= 500 ? new AccountUnreachable().message : 'That didn’t work. Try again.'))
}

const json = (method: string, body: unknown): RequestInit => ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

/** One list call serves both `listPacks` and `listCards`, which screens ask for together. */
let inflight: Promise<{ packs: ListedPack[]; cards: SrsCard[] }> | null = null
function list() {
  inflight ??= call('/api/me/study')
    .then(ok)
    .then((r) => r.json() as Promise<{ packs: ListedPack[]; cards: SrsCard[] }>)
    .finally(() => setTimeout(() => (inflight = null), 0))
  return inflight
}

export const listPacks = async () => (await list()).packs
export const listCards = async () => (await list()).cards
export const listLog = async () => (await exportAll()).log

export async function getPack(id: string): Promise<LocalPack | undefined> {
  const res = await call(`/api/me/study/packs/${encodeURIComponent(id)}`)
  if (res.status === 404) return undefined
  return ((await (await ok(res)).json()) as { pack: LocalPack }).pack
}

export async function savePack(p: ListedPack, _now = Date.now()) {
  let pack: LocalPack = p
  // A pack from the list has no pages; never let that overwrite the stored source.
  if (p.pages === null && p.hasPages) pack = { ...p, pages: (await getPack(p.id))?.pages ?? null }
  const { hasPages: _h, ...body } = pack as ListedPack
  await ok(await call(`/api/me/study/packs/${encodeURIComponent(p.id)}`, json('PUT', body)))
}

export async function deletePack(id: string) {
  const res = await call(`/api/me/study/packs/${encodeURIComponent(id)}`, { method: 'DELETE' })
  if (res.status !== 404) await ok(res)
}

export async function recordReview(card: SrsCard, entry: LogEntry) {
  await ok(await call('/api/me/study/reviews', json('POST', { card, entry })))
}

export const findBySlug = async (slug: string) => (await listPacks()).find((p) => p.slug === slug)

export async function exportAll(): Promise<StudyExport> {
  const res = await ok(await call('/api/me/export'))
  return ((await res.json()) as { study: StudyExport }).study
}

/** Imports a file into the account with the same merge rules as claiming a device. */
export async function importAll(data: unknown): Promise<number> {
  const res = await ok(await call('/api/me/claim', json('POST', data)))
  const out = (await res.json()) as { packs: number; updated: number }
  return out.packs + out.updated
}
