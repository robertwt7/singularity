import { cardKey, cleanStudyExport, reconcileCards, type LocalPack, type LogEntry, type SrsCard, type StudyExport } from '@singularity/nodes/study'

/**
 * A guest's Study state, in this browser's IndexedDB: packs (with the source text of your own packs,
 * so citations can be shown), FSRS card state and the full review log. Nothing here goes to the
 * server unless you publish a pack (then only its questions) or sign in (then it moves to your
 * account and is cleared from here). `./store` picks this or `./remote`.
 */

const DB = 'singularity-study'
const VERSION = 1
let opening: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      db.createObjectStore('packs', { keyPath: 'id' })
      db.createObjectStore('cards', { keyPath: 'key' }).createIndex('packId', 'packId')
      db.createObjectStore('log', { autoIncrement: true }).createIndex('packId', 'packId')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => {
      opening = null
      reject(req.error)
    }
  })
  return opening
}

const done = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })

const request = <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })

async function all<T>(store: 'packs' | 'cards' | 'log'): Promise<T[]> {
  const db = await open()
  return request(db.transaction(store).objectStore(store).getAll() as IDBRequest<T[]>)
}

export const listPacks = async () => (await all<LocalPack>('packs')).sort((a, b) => b.updatedAt - a.updatedAt)
export const listCards = () => all<SrsCard>('cards')
export const listLog = () => all<LogEntry>('log')

export async function getPack(id: string): Promise<LocalPack | undefined> {
  const db = await open()
  return request(db.transaction('packs').objectStore('packs').get(id) as IDBRequest<LocalPack | undefined>)
}

/** Saves a pack and keeps its cards in step: new items get a card due now, deleted items lose theirs. */
export async function savePack(p: LocalPack, now = Date.now()) {
  const db = await open()
  const tx = db.transaction(['packs', 'cards'], 'readwrite')
  tx.objectStore('packs').put(p)
  const cards = tx.objectStore('cards')
  const existing = (await request(cards.index('packId').getAll(p.id) as IDBRequest<SrsCard[]>)) ?? []
  const { add, remove } = reconcileCards(p.id, p.pack.items.map((i) => i.id), existing, now)
  for (const key of remove) cards.delete(key)
  for (const c of add) cards.put(c)
  await done(tx)
}

export async function deletePack(id: string) {
  const db = await open()
  const tx = db.transaction(['packs', 'cards'], 'readwrite')
  tx.objectStore('packs').delete(id)
  const cards = tx.objectStore('cards')
  for (const key of await request(cards.index('packId').getAllKeys(id))) cards.delete(key)
  await done(tx)
}

/** Stores one answered card: its new schedule and the log line. */
export async function recordReview(card: SrsCard, entry: LogEntry) {
  const db = await open()
  const tx = db.transaction(['cards', 'log'], 'readwrite')
  tx.objectStore('cards').put(card)
  tx.objectStore('log').add(entry)
  await done(tx)
}

export const findBySlug = async (slug: string) => (await listPacks()).find((p) => p.slug === slug)

// ── Export / import: history lives on this device, so let people carry it ─────────────────────

export async function exportAll(): Promise<StudyExport> {
  const [packs, cards, log] = await Promise.all([listPacks(), listCards(), listLog()])
  return { app: 'singularity-study', version: 1, exportedAt: Date.now(), packs, cards, log }
}

/** Merges an export into this browser. Invalid packs are skipped; returns how many packs came in. */
export async function importAll(data: unknown): Promise<number> {
  const d = cleanStudyExport(data)
  const packs = d.packs
  const ids = new Set(packs.map((p) => p.id))
  const db = await open()
  const tx = db.transaction(['packs', 'cards', 'log'], 'readwrite')
  for (const p of packs) tx.objectStore('packs').put(p)
  for (const c of d.cards) if (ids.has(c.packId) && c.key === cardKey(c.packId, c.itemId)) tx.objectStore('cards').put(c)
  for (const l of d.log) if (ids.has(l.packId)) tx.objectStore('log').add(l)
  await done(tx)
  // Items without a card (older exports) still get scheduled.
  for (const p of packs) await savePack(p)
  return packs.length
}

/** Empties this browser's Study store, once its contents are safely in an account. */
export async function clearAll() {
  const db = await open()
  const tx = db.transaction(['packs', 'cards', 'log'], 'readwrite')
  for (const store of ['packs', 'cards', 'log'] as const) tx.objectStore(store).clear()
  await done(tx)
}
