import { pickSyncedPrefs, SYNCED_PREFS, type SyncedPref } from '@singularity/core'
import { engine } from '../engine/engine'
import { sessionLost, signedInUser } from './auth'

/**
 * Coach preferences (nickname, rep settings, speech script…). They live in localStorage as
 * `singularity.<key>`, so every screen reads them synchronously; when signed in, each change is
 * also pushed to the account (debounced) so they follow you. API keys are never among them.
 */

const lsKey = (k: SyncedPref) => `singularity.${k}`

export function getPref(key: SyncedPref): string | null {
  try {
    return localStorage.getItem(lsKey(key))
  } catch {
    return null
  }
}

export function setPref(key: SyncedPref, value: string) {
  try {
    localStorage.setItem(lsKey(key), value)
  } catch {
    return
  }
  schedulePush()
}

export function removePref(key: SyncedPref) {
  try {
    localStorage.removeItem(lsKey(key))
  } catch {
    return
  }
  schedulePush()
}

/** Reads a JSON-valued preference, falling back when it is missing or unreadable. */
export function getJsonPref<T extends object>(key: SyncedPref, fallback: T): T {
  try {
    return { ...fallback, ...JSON.parse(getPref(key) ?? '{}') }
  } catch {
    return fallback
  }
}

export const setJsonPref = (key: SyncedPref, value: object) => setPref(key, JSON.stringify(value))

/** Every synced preference set on this device. */
export function snapshot(): Partial<Record<SyncedPref, string>> {
  const out: Partial<Record<SyncedPref, string>> = {}
  for (const k of SYNCED_PREFS) {
    const v = getPref(k)
    if (v !== null) out[k] = v
  }
  return out
}

let timer: ReturnType<typeof setTimeout> | undefined

function schedulePush() {
  if (!signedInUser()) return
  clearTimeout(timer)
  timer = setTimeout(() => void pushPrefs(), 1000)
}

async function pushPrefs() {
  if (!signedInUser()) return
  const res = await engine.services.api
    .fetch('/api/me/prefs', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(snapshot()) })
    .catch(() => null)
  if (res?.status === 401) sessionLost()
}

/**
 * On sign-in: the account's preferences win where they exist; anything only this device had is
 * added to the account. An account with none yet takes this device's.
 */
export async function pullPrefs() {
  const res = await engine.services.api.fetch('/api/me/prefs').catch(() => null)
  if (!res?.ok) return
  const server = pickSyncedPrefs(((await res.json()) as { prefs: unknown }).prefs)
  const mine = snapshot()
  for (const [k, v] of Object.entries(server)) localStorage.setItem(lsKey(k as SyncedPref), v)
  if (Object.keys(mine).some((k) => !(k in server))) await pushPrefs()
}

/** Signing out leaves this device as an empty guest. */
export function clearPrefs() {
  clearTimeout(timer)
  for (const k of SYNCED_PREFS) {
    try {
      localStorage.removeItem(lsKey(k))
    } catch {
      /* storage blocked */
    }
  }
}
