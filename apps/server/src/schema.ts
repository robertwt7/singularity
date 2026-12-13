// The single source of truth for the database schema.
// After changing it, run `make db-migration` and commit the generated SQL in ./drizzle.
import { blob, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const rituals = sqliteTable(
  'rituals',
  {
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
  },
  (t) => [index('rituals_created').on(t.createdAt)],
)

export const voices = sqliteTable('voices', {
  id: text('id').primaryKey(),
  clientId: text('client_id').notNull(),
  refAudio: blob('ref_audio', { mode: 'buffer' }).notNull(),
  refText: text('ref_text').notNull(),
  createdAt: integer('created_at').notNull(),
})

/** One finished coach session (a set of reps, a speech run, a pulse reading), scoped to a browser. */
export const sessions = sqliteTable(
  'sessions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    clientId: text('client_id').notNull(),
    kind: text('kind', { enum: ['reps', 'speech', 'pulse', 'desk', 'translate', 'hands'] }).notNull(),
    /** What was done: the exercise, the speech mode, the breathing pattern. */
    detail: text('detail').notNull().default(''),
    /** The headline number: reps, seconds held, words per minute, bpm. */
    value: integer('value').notNull(),
    /** 0-100 quality score (form, delivery, signal). */
    score: integer('score'),
    durationMs: integer('duration_ms').notNull(),
    data: text('data', { mode: 'json' }).$type<Record<string, unknown>>(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('sessions_client_kind').on(t.clientId, t.kind, t.createdAt)],
)

export const challenges = sqliteTable('challenges', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  slug: text('slug').notNull().unique(),
  exercise: text('exercise').notNull(),
  target: integer('target').notNull(),
  name: text('name').notNull(),
  clientId: text('client_id').notNull(),
  createdAt: integer('created_at').notNull(),
})

export const challengeAttempts = sqliteTable(
  'challenge_attempts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    challengeSlug: text('challenge_slug')
      .notNull()
      .references(() => challenges.slug, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    count: integer('count').notNull(),
    formScore: integer('form_score'),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('attempts_challenge').on(t.challengeSlug, t.count)],
)
