// The single source of truth for the database schema.
// After changing it, run `make db-migration` and commit the generated SQL in ./drizzle.
import { blob, foreignKey, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

// ── Accounts (Better Auth) ─────────────────────────────────────────────────────────────────────
// Better Auth owns these four tables. JS keys are its field names; the `auth_` prefix keeps them
// apart from our own coach `sessions` table. The drizzle adapter finds each one by its table name.

const ms = (name: string) => integer(name, { mode: 'timestamp_ms' })

export const authUser = sqliteTable('auth_user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  image: text('image'),
  createdAt: ms('created_at').notNull(),
  updatedAt: ms('updated_at').notNull(),
})

export const authSession = sqliteTable(
  'auth_session',
  {
    id: text('id').primaryKey(),
    expiresAt: ms('expires_at').notNull(),
    token: text('token').notNull().unique(),
    createdAt: ms('created_at').notNull(),
    updatedAt: ms('updated_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => authUser.id, { onDelete: 'cascade' }),
  },
  (t) => [index('auth_session_user').on(t.userId)],
)

export const authAccount = sqliteTable(
  'auth_account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => authUser.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: ms('access_token_expires_at'),
    refreshTokenExpiresAt: ms('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: ms('created_at').notNull(),
    updatedAt: ms('updated_at').notNull(),
  },
  (t) => [index('auth_account_user').on(t.userId)],
)

export const authVerification = sqliteTable(
  'auth_verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: ms('expires_at').notNull(),
    createdAt: ms('created_at').notNull(),
    updatedAt: ms('updated_at').notNull(),
  },
  (t) => [index('auth_verification_identifier').on(t.identifier)],
)

// ── App data ───────────────────────────────────────────────────────────────────────────────────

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
    /** The account that published it. Deleting the account keeps the link up, without an author. */
    userId: text('user_id').references(() => authUser.id, { onDelete: 'set null' }),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('rituals_created').on(t.createdAt)],
)

export const voices = sqliteTable('voices', {
  id: text('id').primaryKey(),
  clientId: text('client_id').notNull(),
  /** Biometric data goes with the account: deleting it deletes the voice. */
  userId: text('user_id').references(() => authUser.id, { onDelete: 'cascade' }),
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
    kind: text('kind', { enum: ['reps', 'speech', 'pulse', 'desk', 'translate', 'hands', 'study'] }).notNull(),
    /** What was done: the exercise, the speech mode, the breathing pattern. */
    detail: text('detail').notNull().default(''),
    /** The headline number: reps, seconds held, words per minute, bpm. */
    value: integer('value').notNull(),
    /** 0-100 quality score (form, delivery, signal). */
    score: integer('score'),
    durationMs: integer('duration_ms').notNull(),
    data: text('data', { mode: 'json' }).$type<Record<string, unknown>>(),
    /** The account that owns this row; deleting the account deletes it. Null for guests. */
    userId: text('user_id').references(() => authUser.id, { onDelete: 'cascade' }),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('sessions_client_kind').on(t.clientId, t.kind, t.createdAt), index('sessions_user_kind').on(t.userId, t.kind, t.createdAt)],
)

export const challenges = sqliteTable('challenges', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  slug: text('slug').notNull().unique(),
  exercise: text('exercise').notNull(),
  target: integer('target').notNull(),
  name: text('name').notNull(),
  clientId: text('client_id').notNull(),
  userId: text('user_id').references(() => authUser.id, { onDelete: 'set null' }),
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

/**
 * A published Study Pack. Immutable like rituals: a fix publishes a new row with `parent_slug`.
 * Holds the generated items only, never the learner's source text.
 */
export const packs = sqliteTable(
  'packs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    /** The pack JSON (`PackSchema` in @singularity/nodes/study). */
    pack: text('pack', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    /** Nickname shown as the pack's author. */
    author: text('author').notNull().default(''),
    clientId: text('client_id').notNull(),
    /** The account that published it. Deleting the account keeps the link up, without an author. */
    userId: text('user_id').references(() => authUser.id, { onDelete: 'set null' }),
    parentSlug: text('parent_slug'),
    featured: integer('featured').notNull().default(0),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('packs_created').on(t.createdAt)],
)

/** One browser's (or, signed in, one person's) first try at a shared pack. Later tries are not stored: the board ranks first attempts only. */
export const packAttempts = sqliteTable(
  'pack_attempts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    packSlug: text('pack_slug')
      .notNull()
      .references(() => packs.slug, { onDelete: 'cascade' }),
    clientId: text('client_id').notNull(),
    name: text('name').notNull(),
    correct: integer('correct').notNull(),
    total: integer('total').notNull(),
    /** 0-100 */
    score: integer('score').notNull(),
    durationMs: integer('duration_ms').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [uniqueIndex('pack_attempts_first').on(t.packSlug, t.clientId), index('pack_attempts_rank').on(t.packSlug, t.score)],
)

/** "Report a bad question." Enough distinct reports hide the item from the quiz without editing the pack. */
export const packFlags = sqliteTable(
  'pack_flags',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    packSlug: text('pack_slug')
      .notNull()
      .references(() => packs.slug, { onDelete: 'cascade' }),
    itemId: text('item_id').notNull(),
    clientId: text('client_id').notNull(),
    reason: text('reason').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [uniqueIndex('pack_flags_once').on(t.packSlug, t.itemId, t.clientId)],
)

// ── A signed-in learner's Study state (guests keep theirs in IndexedDB) ─────────────────────────

/** One of a person's Study Packs, source pages included so citations work on every device. */
export const studyPacks = sqliteTable(
  'study_packs',
  {
    userId: text('user_id')
      .notNull()
      .references(() => authUser.id, { onDelete: 'cascade' }),
    /** The client's pack UUID (`LocalPack.id`). */
    id: text('id').notNull(),
    pack: text('pack', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    pages: text('pages', { mode: 'json' }).$type<{ page: number; text: string }[]>(),
    origin: text('origin', { enum: ['own', 'shared', 'sample'] }).notNull(),
    slug: text('slug'),
    parentSlug: text('parent_slug'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] }), index('study_packs_updated').on(t.userId, t.updatedAt)],
)

/** FSRS state for one item of one pack. */
export const studyCards = sqliteTable(
  'study_cards',
  {
    userId: text('user_id').notNull(),
    packId: text('pack_id').notNull(),
    itemId: text('item_id').notNull(),
    card: text('card', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    due: integer('due').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.packId, t.itemId] }),
    index('study_cards_due').on(t.userId, t.due),
    foreignKey({ columns: [t.userId, t.packId], foreignColumns: [studyPacks.userId, studyPacks.id] }).onDelete('cascade'),
  ],
)

/** The review log: one line per answered card. */
export const studyReviews = sqliteTable(
  'study_reviews',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: text('user_id').notNull(),
    packId: text('pack_id').notNull(),
    itemId: text('item_id').notNull(),
    entry: text('entry', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    reviewedAt: integer('reviewed_at').notNull(),
  },
  (t) => [
    index('study_reviews_pack').on(t.userId, t.packId),
    foreignKey({ columns: [t.userId, t.packId], foreignColumns: [studyPacks.userId, studyPacks.id] }).onDelete('cascade'),
  ],
)

/** Coach preferences (`SYNCED_PREFS`) that follow the account. */
export const userPrefs = sqliteTable('user_prefs', {
  userId: text('user_id')
    .primaryKey()
    .references(() => authUser.id, { onDelete: 'cascade' }),
  data: text('data', { mode: 'json' }).$type<Record<string, string>>().notNull(),
  updatedAt: integer('updated_at').notNull(),
})
