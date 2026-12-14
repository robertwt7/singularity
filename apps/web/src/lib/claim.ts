import { engine } from '../engine/engine'
import { useStore } from '../store'
import { onUserChange, sessionLost } from './auth'
import { pullPrefs } from './prefs'

/**
 * When someone signs in, this browser's guest data moves into their account: coach history, a
 * cloned voice, published links (server side, by `x-client-id`) and Study packs, cards and log
 * (posted from IndexedDB, then cleared here once the account has them). Claiming is idempotent on
 * the server, so it runs on every sign-in and app start; a failure leaves everything local and
 * retries next time. Then the account's preferences are pulled in.
 */

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

async function claimDevice() {
  // Study's IndexedDB code loads only when someone signs in.
  const local = await import('../coach/study/local')
  let data: Awaited<ReturnType<typeof local.exportAll>> | null = null
  try {
    data = await local.exportAll()
  } catch {
    data = null // storage blocked: still claim the server-side rows
  }
  const hasStudy = !!data && (data.packs.length > 0 || data.log.length > 0)
  const res = await engine.services.api
    .fetch('/api/me/claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: hasStudy ? JSON.stringify(data) : '' })
    .catch(() => null)
  if (res?.status === 401) sessionLost()
  if (!res?.ok) return
  const moved = (await res.json()) as { sessions: number; voices: number; published: number; packs: number; updated: number }
  if (hasStudy) await local.clearAll().catch(() => {})
  const parts = [
    moved.packs + moved.updated ? plural(moved.packs + moved.updated, 'pack', 'packs') : '',
    moved.sessions ? plural(moved.sessions, 'session', 'sessions') : '',
    moved.voices ? 'your voice' : '',
    moved.published ? plural(moved.published, 'shared link', 'shared links') : '',
  ].filter(Boolean)
  if (parts.length) {
    const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]
    useStore.getState().toast(`Moved ${list} into your account.`)
  }
}

let running: Promise<void> | null = null

async function syncAccount() {
  await claimDevice()
  await pullPrefs()
  useStore.getState().set({ syncedAt: Date.now() })
}

/** Starts watching for sign-ins. Call once at startup. */
export function startAccountSync() {
  return onUserChange((user) => {
    if (!user) return
    running ??= syncAccount().finally(() => (running = null))
  })
}
