import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as schema from './schema'

export * from './schema'

/** Generated SQL migrations (`make db-migration`), applied in order on every start. */
export const MIGRATIONS_DIR = fileURLToPath(new URL('../drizzle', import.meta.url))

export function openDb(path: string) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const sqlite = new Database(path)
  sqlite.pragma('journal_mode = WAL')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  // Throws if a migration fails, so the server never runs against a half-migrated database.
  migrate(db, { migrationsFolder: MIGRATIONS_DIR })
  return db
}

export type Db = ReturnType<typeof openDb>
