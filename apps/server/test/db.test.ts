import Database from 'better-sqlite3'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { openDb } from '../src/db'

const tables = (path: string) =>
  new Database(path)
    .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name`)
    .all()
    .map((r) => (r as { name: string }).name)

// The schema as created by the pre-migrations bootstrap (v1).
const LEGACY = `
CREATE TABLE rituals (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '', graph TEXT NOT NULL, thumbnail BLOB, thumbnail_type TEXT, parent_slug TEXT,
  featured INTEGER NOT NULL DEFAULT 0, views INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE INDEX rituals_created ON rituals(created_at DESC);
CREATE TABLE voices (id TEXT PRIMARY KEY, client_id TEXT NOT NULL, ref_audio BLOB NOT NULL, ref_text TEXT NOT NULL, created_at INTEGER NOT NULL);
`

const tmp = () => join(mkdtempSync(join(tmpdir(), 'sing-db-')), 'test.db')

describe('migrations', () => {
  it('builds every table on a fresh database', () => {
    const path = tmp()
    openDb(path)
    expect(tables(path)).toEqual(
      expect.arrayContaining(['__drizzle_migrations', 'rituals', 'voices', 'sessions', 'challenges', 'challenge_attempts']),
    )
  })

  it('upgrades a database created by the v1 bootstrap and keeps its rows', () => {
    const path = tmp()
    const legacy = new Database(path)
    legacy.exec(LEGACY)
    legacy.prepare(`INSERT INTO rituals (slug, title, graph, created_at) VALUES ('keep-me', 'Old', '{}', 1)`).run()
    legacy.close()

    openDb(path)
    const raw = new Database(path)
    expect(raw.prepare(`SELECT title FROM rituals WHERE slug='keep-me'`).get()).toEqual({ title: 'Old' })
    expect(tables(path)).toContain('sessions')
  })

  it('is a no-op the second time', () => {
    const path = tmp()
    openDb(path)
    const count = () => new Database(path).prepare('SELECT count(*) AS n FROM __drizzle_migrations').get()
    const before = count()
    expect(() => openDb(path)).not.toThrow()
    expect(count()).toEqual(before)
  })
})
