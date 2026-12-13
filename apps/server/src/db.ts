import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { integer, sqliteTable, text, blob } from 'drizzle-orm/sqlite-core'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export const rituals = sqliteTable('rituals', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  graph: text('graph').notNull(),
  thumbnail: blob('thumbnail', { mode: 'buffer' }),
  thumbnailType: text('thumbnail_type'),
  parentSlug: text('parent_slug'),
  featured: integer('featured').notNull().default(0),
  views: integer('views').notNull().default(0),
  createdAt: integer('created_at').notNull(),
})

export const voices = sqliteTable('voices', {
  id: text('id').primaryKey(),
  clientId: text('client_id').notNull(),
  refAudio: blob('ref_audio', { mode: 'buffer' }).notNull(),
  refText: text('ref_text').notNull(),
  createdAt: integer('created_at').notNull(),
})

const BOOTSTRAP = `
CREATE TABLE IF NOT EXISTS rituals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  graph TEXT NOT NULL,
  thumbnail BLOB,
  thumbnail_type TEXT,
  parent_slug TEXT,
  featured INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS rituals_created ON rituals(created_at DESC);
CREATE TABLE IF NOT EXISTS voices (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  ref_audio BLOB NOT NULL,
  ref_text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
`

export function openDb(path: string) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const sqlite = new Database(path)
  sqlite.pragma('journal_mode = WAL')
  sqlite.exec(BOOTSTRAP)
  return drizzle(sqlite, { schema: { rituals, voices } })
}

export type Db = ReturnType<typeof openDb>
