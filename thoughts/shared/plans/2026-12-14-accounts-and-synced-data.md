# Accounts and synced data: implementation plan

## Overview

Add optional accounts to Singularity: email and password plus Google, through Better Auth. A signed-in person's data then lives in SQLite under their user id and follows them to any device:
- Study Packs, including source pages, FSRS card state and the review log;
- coach history;
- coach preferences;
- the cloned voice;
- authorship of what they publish.

Guests keep everything they have today, on their device. The first time someone signs in, this browser's data moves into their account. Shared links (`/s`, `/c`, rituals) keep working for anyone with no account and no keys.

## Owner decisions (2026-12-14)

- **Sign-in methods:** email and password, plus Google OAuth.
- **Email sending:** with no sender configured, reset and verification links are logged to the server console. Setting `RESEND_API_KEY` turns on real email.
- **Accounts are optional.** Everything works signed out, on this device. Signing in syncs, and on first sign-in this browser's data is claimed into the account.
- **Signed-in Study data is stored in full on the server**, source text included, so citations work on every device. Guests stay device-only. "Delete my account" deletes all of it.
- **Data that moves to the account:**
  - coach history;
  - authorship of packs, challenges and rituals;
  - coach preferences;
  - the cloned voice.

## Current state

- **Identity is a random per-browser id.** `clientId()` (`apps/web/src/lib/keys.ts:19`) stores a UUID in `localStorage['singularity.clientId']`. `engine.services.api.fetch` sends it as `x-client-id` on every request (`apps/web/src/engine/engine.ts:73`). The server reads it with `clientOf()` (`apps/server/src/routes/coach.ts:22`).
- **Tables keyed on `client_id`:**
  - `sessions` (coach history; `GET /api/sessions` filters by it);
  - `voices` (speak checks `voices.clientId === x-client-id`, `app.ts` `/api/voice/speak`);
  - `challenges`;
  - `packs`;
  - `pack_attempts` (unique `(pack_slug, client_id)` = first attempt per browser);
  - `pack_flags`.

  `rituals` has no owner column at all.
- **Study data is IndexedDB only:** `apps/web/src/coach/study/db.ts`. It holds the packs store (with `pages`), cards (FSRS `SrsCard`) and the log (`LogEntry`). The call sites are:
  - `StudyCoach.tsx`: `listPacks`, `listCards`;
  - `Home.tsx`: list, delete, export, import, save;
  - `Make.tsx`, `Review.tsx`: `savePack`;
  - `Practice.tsx`: `getPack`, `recordReview`, `savePack`;
  - `Quiz.tsx`: `findBySlug`, `savePack`, `recordReview`.
- **Preferences live in localStorage** (all keys start with `singularity.`):
  - `name`, `reps`, `desk`, `translate`, `pulse.pattern`;
  - `hands.recipe`, `hands.own`;
  - `speak.mode`, `speak.pick`, `speak.questions`, `speak.script`;
  - `coachVoice`, `voiceId`.

  The API keys (`singularity.keys`) stay in the browser and are never synced.
- **CORS:** `cors({ origin: (o) => o })` without credentials (`app.ts`). Cookies are therefore never usable cross-origin. That stays true; same-origin is the only path for cookies.
- **Dev topology:** in dev, the app at :5173 (Vite) and the landing at :3000 (Next) both proxy `/api` to Hono :8787. Cookies ignore ports, so one `localhost` cookie works for both. Production is one origin.
- **Package compatibility:** Better Auth **1.7.30** (checked against the installed package):
  - supports drizzle-orm `^0.45.2` and drizzle-kit `>=0.31.4`;
  - ships `better-auth/adapters/drizzle`, `better-auth/react` (`createAuthClient`, `useSession()` → `{ data, isPending, error, refetch }`) and `better-auth/api` (`APIError`);
  - telemetry defaults to off;
  - its zod 4 is a nested dependency, so our zod 3 pin is untouched;
  - no Node engine constraint (we run Node 22.17).

  Core models and fields:
  - `user`: name, email, emailVerified, image, createdAt, updatedAt;
  - `session`: expiresAt, token, createdAt, updatedAt, ipAddress, userAgent, userId;
  - `account`: accountId, providerId, userId, accessToken, refreshToken, idToken, accessTokenExpiresAt, refreshTokenExpiresAt, scope, password, createdAt, updatedAt;
  - `verification`: identifier, value, expiresAt, createdAt, updatedAt.

  Tables are renamed with `modelName`. Field names map from the Drizzle JS keys.

## Desired end state

A visitor can register at `/app/signup` (email and password, or "Continue with Google") and sign in at `/app/signin`. They can reset a password through `/app/reset-password`. On `/app/account` they can see their account, export their data, sign out and delete the account.

Once signed in:
1. Making a pack on a laptop means it appears on a phone after sign-in, with source pages, due cards and the review log.
2. Coach history and streaks are the same on every device.
3. Preferences (nickname, rep prefs, speech script and so on) follow the account.
4. A voice cloned on one device speaks on another, and the live-recording consent rule is unchanged.
5. Packs, challenges and rituals they publish record `user_id`.
6. Quiz and challenge boards count one first attempt per **person** when signed in, and one per browser when not.

Guests see no change, except a quiet "Sign in to keep this on every device" line. Deleting the account removes every user-owned row. Published links stay up, with their author detached.

**Verify:**
- `make check` is green, including the new server tests.
- A Playwright script runs the flows under "Manual testing steps" in two browser contexts.

## What we're NOT doing

- **No offline sync engine.** Signed in, the server is the source of truth for Study. Practising needs the network, and IndexedDB is not used as a cache. The guest mode stays fully offline.
- **No syncing of API keys** (fal or Anthropic) or the owner token. Keys stay in the browser, as the Settings copy promises.
- **No GitHub or Apple login, no passkeys, no 2FA, no organisations or teacher roles.** All of these are one Better Auth plugin each, later.
- **No email verification gate.** Sign-in works unverified. Verification emails are sent only when a sender is configured.
- **No server-side spending on behalf of users:** accounts don't unlock the owner's Anthropic or fal keys. `OWNER_TOKEN` gating is unchanged.
- **No migration of `pack_attempts` or `challenge_attempts` history.** Boards keep their rows; only new attempts use the per-person key.
- **No change to how shared quizzes reveal answers**, or to the moderation, flag or prune rules.

## Implementation approach

Follow the repo's grain:
- schema first in `schema.ts`, then `make db-migration`, with the generated SQL committed;
- pure logic in libs, where it can be tested;
- Hono routes built with `createApp` dependency injection;
- React screens that call `engine.services.api.fetch`, which already goes same-origin, so cookies flow with no change.

Better Auth owns the auth tables and `/api/auth/*`. Everything else is our code. One middleware puts `user` on the Hono context. Routes then pick "who": `user ? 'u:' + user.id : clientId`.

On the web side, one Study storage interface hides whether data is in IndexedDB (guest) or on the server (signed in). The six call sites change only their import.

---

## Phase 1: Auth on the server

### Overview
Better Auth is mounted at `/api/auth/*`, backed by drizzle and SQLite, with email and password plus Google. A session middleware adds `GET /api/me`. Nothing user-owned exists yet.

### Changes required

#### 1. Dependency
**File:** `apps/server/package.json`
- Add `"better-auth": "1.7.30"`, pinned exactly like `@hono/node-ws`.
- Run `pnpm install`.

#### 2. Schema: auth tables
**File:** `apps/server/src/schema.ts`
- Generate the reference schema once with `pnpm dlx auth@1.7.30 generate --adapter drizzle --dialect sqlite --output /tmp/...` against a throwaway config.
- Hand-port it into `schema.ts` as `authUser`, `authSession`, `authAccount` and `authVerification`:
  - table names `auth_user`, `auth_session`, `auth_account`, `auth_verification`;
  - snake_case column names;
  - camelCase JS keys matching Better Auth's field names;
  - dates as `integer(..., { mode: 'timestamp_ms' })`, booleans as `integer(..., { mode: 'boolean' })`;
  - `auth_session.user_id` and `auth_account.user_id` reference `auth_user.id` with `onDelete: 'cascade'`;
  - unique `auth_user.email` and `auth_session.token`, plus an index on `auth_session.user_id`.

  The `auth_` prefix keeps them apart from our coach `sessions` table.
- Run `make db-migration`, which produces `apps/server/drizzle/0003_*.sql`, and commit it.

#### 3. Config and env
**Files:** `apps/server/src/config.ts`, `.env.example`
- Add these to `Config`:
  - `authUrl`: `BETTER_AUTH_URL`, defaulting to the origin of `PUBLIC_APP_URL`, else `http://localhost:${port}`;
  - `authSecret`: `BETTER_AUTH_SECRET`;
  - `trustedOrigins`: `TRUSTED_ORIGINS` (comma-separated) plus `authUrl`. Outside production, also `http://localhost:5173`, `:3000` and `:8787`, and the `127.0.0.1` variants;
  - `googleClientId` and `googleClientSecret`: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`;
  - `resendKey` and `mailFrom`: `RESEND_API_KEY` and `MAIL_FROM`.
- **Secret:** if `BETTER_AUTH_SECRET` is unset, `loadAuthSecret(dataDir)` reads or creates `${dataDir}/auth-secret` (32 random bytes, base64, mode 0600) and logs that it did. Sessions then survive restarts without setup. `:memory:` tests pass a fixed secret.
- Document each variable in `.env.example`. The Google redirect URI to register is `${BETTER_AUTH_URL}/api/auth/callback/google`.

#### 4. Mailer
**File:** `apps/server/src/mail.ts` (new)
```ts
export interface Mailer { send(to: string, subject: string, text: string): Promise<void> }
// Resend over fetch when RESEND_API_KEY + MAIL_FROM are set (no SDK dependency);
// otherwise log `[mail] to=… subject=… link=…` to the console for local use.
export function mailerFrom(cfg: Config): Mailer
```
- `AppDeps` gains `mailer?: Mailer` so tests can capture reset links.
- Never log anything but the link and the recipient's domain in production. Locally (no sender) it logs the full link.

#### 5. Auth instance
**File:** `apps/server/src/auth.ts` (new)
```ts
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'

export function createAuth({ db, config, mailer }: { db: Db; config: Config; mailer: Mailer }) {
  return betterAuth({
    baseURL: config.authUrl,
    basePath: '/api/auth',
    secret: config.authSecret,
    trustedOrigins: config.trustedOrigins,
    database: drizzleAdapter(db, { provider: 'sqlite', schema: { user: authUser, session: authSession, account: authAccount, verification: authVerification } }),
    user: { modelName: 'auth_user', deleteUser: { enabled: true } },
    session: { modelName: 'auth_session', expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
    account: { modelName: 'auth_account', accountLinking: { enabled: true, trustedProviders: ['google'] } },
    verification: { modelName: 'auth_verification' },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => void mailer.send(user.email, 'Reset your Singularity password', …url),
    },
    emailVerification: { sendOnSignUp: mailer.real, sendVerificationEmail: async ({ user, url }) => void mailer.send(…) },
    socialProviders: config.googleClientId ? { google: { clientId: config.googleClientId, clientSecret: config.googleClientSecret! } } : {},
    rateLimit: { enabled: true, window: 60, max: 30 },
    advanced: { cookiePrefix: 'singularity', ipAddress: { ipAddressHeaders: ['x-forwarded-for'] } },
    telemetry: { enabled: false },
  })
}
export type Auth = ReturnType<typeof createAuth>
export type AuthUser = Auth['$Infer']['Session']['user']
```
- Verify the option names against the installed `.d.mts` while building. `requestPasswordReset` is the client method name.
- `AppDeps` gains `auth?: Auth`; the default is `createAuth(...)`.
- `/api/capabilities` gains `auth: { google: boolean, email: boolean }`, so the UI hides the Google button when it isn't configured.

#### 6. Mount and middleware
**File:** `apps/server/src/app.ts`
- `app.on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(c.req.raw))` goes before the `/api/*` 404 catch-all.
- A typed `Hono<{ Variables: { user: AuthUser | null } }>`, with middleware on `/api/*` that skips `/api/auth/*`:
  `c.set('user', (await auth.api.getSession({ headers: c.req.raw.headers }))?.user ?? null)`.
- Helpers live in `apps/server/src/identity.ts` (new):
  - `userOf(c)`;
  - `actorOf(c)`, which returns `'u:' + user.id` when signed in, else `clientOf(c)`. It is used for attempt and flag dedupe and for rate-limit buckets;
  - `requireUser(c)`, which returns a 401 `{ code: 'signed-out' }`.
- **CSRF guard** for `/api/me/*` writes: reject any `POST`, `PUT` or `DELETE` whose `Origin` header is present and not in `trustedOrigins` (403). Cookies are `SameSite=Lax` (the Better Auth default), so this is a second line of defence.
- Add `x-client-id` to nothing new; the CORS list is unchanged.

#### 7. `GET /api/me`
**File:** `apps/server/src/routes/me.ts` (new)
- Returns `{ user: { id, name, email, image, emailVerified, createdAt } | null }`.
- Phase 2 adds the rest of `/api/me`.

### Success criteria

#### Automated verification
- [x] `make db-migration` generates `0003_*.sql` creating the four `auth_*` tables, and the server boots on a fresh DB and on the existing dev DB.
- [x] New `apps/server/test/auth.test.ts`, using `app.request` with an in-memory DB, a fixed secret and a capturing mailer:
  - sign up with `POST /api/auth/sign-up/email` and get a `set-cookie`;
  - `GET /api/me` with that cookie returns the user, and without it returns `{ user: null }`;
  - sign in with a wrong password returns 401, and the right password returns a cookie;
  - request a password reset; the mailer captures a link; reset with its token; the old password fails;
  - `/api/capabilities` reports `auth.google: false` when it isn't configured;
  - a `POST /api/me/...` with `Origin: https://evil.example` returns 403.
- [x] `make check` is green.

#### Manual verification
- [ ] With `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` set and the redirect URI registered, Google sign-in completes in dev and lands back on the app.

**Implementation note:** pause after this phase and confirm Google works with the owner's OAuth client before going on. If no client exists yet, continue: everything else is testable without it.

---

## Phase 2: User-owned data on the server

### Overview
Add `user_id` to the existing per-browser tables and new tables for Study state and preferences, plus the `/api/me` routes for reading and writing them, claim, export and delete.

### Changes required

#### 1. Schema
**File:** `apps/server/src/schema.ts`, then `make db-migration` (`0004_*.sql`)
- `sessions.userId`: `text('user_id').references(() => authUser.id, { onDelete: 'cascade' })`, nullable, plus index `sessions_user_kind (user_id, kind, created_at)`.
- `voices.userId`: nullable FK, cascade. Biometric data goes with the account.
- `packs.userId`, `challenges.userId`, `rituals.userId`: nullable FK with `onDelete: 'set null'`. Published links survive account deletion, without an author.
- New tables:
```ts
studyPacks = sqliteTable('study_packs', {
  userId: text('user_id').notNull().references(() => authUser.id, { onDelete: 'cascade' }),
  id: text('id').notNull(),                 // the client's pack UUID (LocalPack.id)
  pack: text('pack', { mode: 'json' }).notNull(),     // PackSchema
  pages: text('pages', { mode: 'json' }),             // SourcePage[] | null
  origin: text('origin', { enum: ['own', 'shared', 'sample'] }).notNull(),
  slug: text('slug'), parentSlug: text('parent_slug'),
  createdAt: integer('created_at').notNull(), updatedAt: integer('updated_at').notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.id] }), index('study_packs_updated').on(t.userId, t.updatedAt)])

studyCards = sqliteTable('study_cards', {
  userId, packId: text('pack_id').notNull(), itemId: text('item_id').notNull(),
  card: text('card', { mode: 'json' }).notNull(),     // SrsCard
  due: integer('due').notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.packId, t.itemId] }), index('study_cards_due').on(t.userId, t.due)])
// FK (user_id, pack_id) → study_packs ON DELETE CASCADE

studyReviews = sqliteTable('study_reviews', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId, packId, itemId, entry: text('entry', { mode: 'json' }).notNull(),   // LogEntry
  reviewedAt: integer('reviewed_at').notNull(),
}, (t) => [index('study_reviews_pack').on(t.userId, t.packId)])

userPrefs = sqliteTable('user_prefs', {
  userId: text('user_id').primaryKey().references(() => authUser.id, { onDelete: 'cascade' }),
  data: text('data', { mode: 'json' }).$type<Record<string, string>>().notNull(),
  updatedAt: integer('updated_at').notNull(),
})
```

#### 2. Pure logic shared by both stores
**File:** `packages/nodes/src/lib/srs.ts`, or a new `lib/studysync.ts` exported from `@singularity/nodes/study`
- `reconcileCards(packId, itemIds, existing: SrsCard[], now)` returns `{ add: SrsCard[], remove: string[] }`. This is today's `savePack` card logic in `db.ts`, extracted so IndexedDB and SQLite behave identically.
- Also export `LocalPack`, `LogEntry`, `PackOrigin` and `StudyExport` zod schemas (`LocalPackSchema`, `LogEntrySchema`, `StudyExportSchema`), so the server validates what the web sends.
- Tests go in `packages/nodes/test/study.test.ts`.

#### 3. Identity-aware existing routes
- **`routes/coach.ts` sessions:**
  - `GET` filters `user_id = user.id` when signed in, else `client_id = x-client-id AND user_id IS NULL`;
  - `POST` stores both `clientId` and `userId`.
- **Challenges, `routes/packs.ts` and `routes/rituals.ts`** inserts store `userId`.
- **Pack attempts and flags** (`routes/packs.ts`) and challenge attempts use `actorOf(c)` in place of `clientOf(c)` for the dedupe key. It is stored in the existing `client_id` column; no schema change.
- **Voices (`app.ts`):**
  - `POST /api/voices` stores `userId`;
  - `/api/voice/speak` allows the voice when `voice.clientId === x-client-id` **or** `voice.userId === user.id`;
  - the consent-line check and live recording are untouched.

#### 4. `/api/me` routes
**File:** `apps/server/src/routes/me.ts`
- All routes need `requireUser`, the `write` limiter on writes, and `bodyLimit` (Hono) of 4 MB on pack writes.

| Route | Does |
|---|---|
| `GET /api/me` | `{ user }`, or `{ user: null }` |
| `GET /api/me/study` | `{ packs: (LocalPack & { hasPages })[], cards: SrsCard[] }`, with `pages: null` and no log, to keep the list light |
| `GET /api/me/study/packs/:id` | one pack with its pages. `remote.getPack` uses it, and the screens that show citations (Practice, Review) already load the pack through `getPack` |
| `PUT /api/me/study/packs/:id` | validate `LocalPackSchema` (pages ≤ 120k chars total, same cap as generate); upsert; `reconcileCards` in one transaction |
| `DELETE /api/me/study/packs/:id` | cascade cards + reviews |
| `POST /api/me/study/reviews` | `{ card, entry }`: update the card's state and `due`, append the log row; 404 if the pack isn't theirs |
| `POST /api/me/claim` | header `x-client-id` + optional body `StudyExport` (see below) |
| `GET /api/me/prefs` / `PUT /api/me/prefs` | whole-object replace; only whitelisted keys (`SYNCED_PREFS`), ≤ 64 KB |
| `GET /api/me/export` | `{ user, study: StudyExport, sessions, prefs, published: { packs, challenges, rituals } }` slugs; JSON download |

- **Limit:** 500 study packs per user (422 beyond).
- **Claim**, idempotent:
  - `UPDATE sessions, voices, packs, challenges SET user_id = :me WHERE client_id = :cid AND user_id IS NULL`;
  - then upsert the posted Study export with these rules:
    - a pack id already on the server keeps the newer `updatedAt`;
    - cards keep the later `last_review`;
    - log rows are appended only for packs that were inserted, not updated, which avoids duplicate history on a second claim.
  - Returns counts.
- `SYNCED_PREFS` lives in `@singularity/core` (`constants.ts`), so web and server share it:
  - `name`, `reps`, `desk`, `translate`, `pulse.pattern`;
  - `hands.recipe`, `hands.own`;
  - `speak.mode`, `speak.pick`, `speak.questions`, `speak.script`;
  - `coachVoice`, `voiceId`.

  The prefix `singularity.` is dropped in storage.

#### 5. Delete account
- Better Auth `deleteUser` with the default auth rule: password, or a fresh session (1 day). The FK cascades do the rest, because `foreign_keys = ON` in `openDb`.
- `user.deleteUser.afterDelete` logs the deletion; no PII is logged.
- A test asserts every user-owned table is empty afterwards, and that published pack and challenge rows remain with `user_id = NULL`.

### Success criteria

#### Automated verification
- [x] `make db-migration` produces `0004_*.sql`. The server boots on the existing dev DB (the columns are added, not recreated with data loss; inspect the SQL) and on a fresh one.
- [x] `packages/nodes/test/study.test.ts`: `reconcileCards` adds and removes correctly, and the export schema rejects junk.
- [x] `apps/server/test/me.test.ts`:
  - signed out, `/api/me/study` returns 401;
  - a pack PUT, then GET, round-trips the pages;
  - cards are reconciled when items change;
  - a review updates `due` and appends the log;
  - another user cannot read or write my pack (404);
  - `claim` moves `client_id` sessions and voices and imports packs;
  - a second claim is a no-op with no duplicate log rows;
  - prefs drop keys that aren't whitelisted;
  - export includes everything;
  - delete cascades, and published rows get `user_id` NULL.
- [x] Existing tests pass, plus:
  - signed-in quiz attempts from two different `x-client-id`s count once;
  - a voice recorded in browser A speaks from browser B for the same user, and not for another user;
  - session history is split between guest and user.
- [x] `make check` is green.

#### Manual verification
- [ ] `make db-studio` shows the new tables and FKs on the dev DB after a restart.

---

## Phase 3: Sign-in and account screens (web and landing)

### Overview
Add an auth client, signed-in state in the store, and sign-up, sign-in, reset and account screens in the Vite app, with entry points in the app and on the landing.

### Changes required

#### 1. Client
- **`apps/web/package.json`:** add `"better-auth": "1.7.30"`.
- **`apps/web/src/lib/auth.ts`** (new):
  - `createAuthClient` from `better-auth/react`, with `baseURL: (import.meta.env.VITE_API_URL || location.origin)` and `basePath: '/api/auth'`;
  - re-export `useSession`;
  - `signedInUser()` reads the zustand store (for non-React code);
  - `onUserChange(cb)`.
- **`apps/web/src/store.ts`:** add `user: { id, name, email, image } | null` and `authReady: boolean`.
- In `App.tsx`, a `useSession()` effect mirrors the session into the store.

#### 2. Routes
**File:** `apps/web/src/lib/router.ts`
- Add `{ kind: 'account'; view: 'signin' | 'signup' | 'reset' | 'profile' }` for `/signin`, `/signup`, `/reset-password` and `/account`, and keep a `next` query param.
- `App.tsx` renders a lazy `AccountShell` for this route, its own chunk, as a full-screen panel like coaches.

#### 3. Screens
**Directory:** `apps/web/src/account/` (new). Bricolage only, `--aura` accent, quiet. Check at 390×844 and on desktop.
- **`SignIn.tsx`:**
  - email, password, "Continue with Google" (hidden unless `caps.auth.google`);
  - "Forgot password?" calls `requestPasswordReset({ email, redirectTo: '/app/reset-password' })` and always shows "If that email has an account, a link is on its way". It never reveals whether the email exists;
  - errors are inline and announced (`aria-live`);
  - on success, navigate to `next` or back.
- **`SignUp.tsx`:**
  - name (shown as your default nickname), email and password (at least 10 characters, with a show/hide toggle);
  - **a required "I'm 13 or older" checkbox.** Study Packs reaches students; COPPA keeps accounts 13+, and guests under 13 keep using everything without one. No date of birth is stored;
  - a privacy line: "Your packs, source text, progress, history, preferences and cloned voice are saved to your account so they follow you. Your API keys stay in this browser. Delete everything any time in Account."
- **`ResetPassword.tsx`:**
  - reads `?token=` and calls `resetPassword({ newPassword, token })`;
  - `?error=INVALID_TOKEN` shows "That link expired", with a resend option.
- **`Account.tsx`:**
  - name, email and sign-in method;
  - "Export my data" (`GET /api/me/export`, downloaded as JSON);
  - change password (`changePassword`);
  - sign out;
  - "Delete my account", with an inline confirm (type `delete`). It asks for the password when the session isn't fresh, and explains it removes packs, source text, history, preferences and the cloned voice, while published links stay up without your name.

#### 4. Entry points
- **App chrome** (`Hud.tsx`/`Dock.tsx`, next to Settings): an account chip, either "Sign in" or the person's initial, leading to `/account`.
- **`CoachTopBar`:** the same chip, compact.
- **Study `Home.tsx` footer:**
  - guest: "Your packs and progress live on this device only. **Sign in** to keep them on every device.";
  - signed in: "Saved to your account".
- **Landing header** (`apps/landing/app/layout.tsx`): add "Sign in", linking to `${APP_URL}/signin`.
- **`robots.ts`:** `/app/` is already disallowed, so sign-in pages stay unindexed.

### Success criteria

#### Automated verification
- [x] `make check` (the web typecheck) is green, and `pnpm --filter @singularity/web build` passes with `AccountShell` in its own chunk.
- [x] Playwright (scratchpad), 390×844 and desktop:
  - sign up, land back, and see the chip with an initial;
  - sign out, then sign in again;
  - a wrong password shows an inline error;
  - forgot password: read the link from the server log (local mailer), open it, set a new password, and sign in with it;
  - with no Google config, no Google button;
  - no console errors;
  - screenshots of each screen.

#### Manual verification
- [ ] The screens look right on a real phone; the keyboard and autofill (`autocomplete="email"`, `"current-password"`, `"new-password"`) behave.
- [ ] Google sign-in end to end (if the owner has set up an OAuth client).

---

## Phase 4: Sync the data on the web

### Overview
Signed-in Study uses the server, sign-in claims this browser's data, preferences sync, and the copy is updated.

### Changes required

#### 1. Study storage switch
- Rename `apps/web/src/coach/study/db.ts` to `local.ts`; its behaviour is unchanged. Card logic uses `reconcileCards`.
- New `remote.ts` implements the same functions over `/api/me/study/*`.
- New `store.ts` exports `listPacks`, `listCards`, `listLog`, `getPack`, `savePack`, `deletePack`, `recordReview`, `findBySlug`, `newPackId`, `exportAll` and `importAll`. Each dispatches to `remote` when `signedInUser()` is set, else `local`.
- The six call sites change only their import, from `./db` to `./store`.
- Signed-in `importAll` posts to `/api/me/claim` with the file's contents, which reuses the merge rules.
- A network failure while signed in shows the existing toast tone: "Couldn't reach your account. Check your connection." It never silently writes locally.
- `StudyCoach.refresh()` reruns when `user` changes.

#### 2. Claim on sign-in
**File:** `apps/web/src/lib/claim.ts` (new)
- When `user` goes from null to a user and `localStorage['singularity.claimed.' + user.id]` is unset:
  1. `exportAll()` from **local** IndexedDB;
  2. `POST /api/me/claim` with `x-client-id` and the export;
  3. on 2xx, clear the local Study IndexedDB (`local.clearAll()`) and set the claimed flag;
  4. toast "Moved 3 packs and 12 sessions into your account."

  On failure, leave the local data and retry at the next start.
- Signing out leaves the device as an empty guest. The copy on the Account screen says so.

#### 3. Preferences
**File:** `apps/web/src/lib/prefs.ts` (new)
- `getPref(key)` and `setPref(key, value)` wrap localStorage for `SYNCED_PREFS`.
- When signed in, `setPref` schedules a debounced (1 s) `PUT /api/me/prefs` with a snapshot of all synced keys.
- On sign-in after the claim: `GET /api/me/prefs`.
  - If the server has data, write it into localStorage (server wins).
  - If the server is empty, push the local snapshot.
- Replace the direct `localStorage` reads and writes for those keys in:
  - `RepCoach`, `DeskCoach`, `TranslateCoach`, `PulseCoach`, `HandsCoach`, `SpeakCoach`;
  - `coach/api.ts` (`savedName`/`rememberName`);
  - `coach/voice.ts` (`singularity.voiceId`).
- Coaches read prefs on mount, so a sign-in mid-session applies on the next visit. That is acceptable and stated in the toast.

#### 4. Copy and docs
- **Study `Make.tsx` privacy note,** signed in: "Your source pages are sent to Claude to write questions and saved to your account so citations work on every device." The guest copy is unchanged.
- **`History.tsx` empty state:** "…on this device" for guests, "…in your account" when signed in.
- **AGENTS.md:**
  - add an "Accounts are optional" design call: guests are device-only, and signed in, the server is the source of truth;
  - API keys are never synced;
  - first sign-in claims data;
  - `actorOf` for dedupe;
  - the `auth_` table prefix;
  - the 13+ sign-up gate;
  - update the Study privacy paragraph ("Source text never leaves the browser…" becomes "…for guests; signed-in users' source pages are stored in their account and deleted with it");
  - add gotchas: the pinned `better-auth` 1.7.30, `BETTER_AUTH_URL` and Google redirect URIs, and that the dev cookie spans ports.
- **Memory:** update `singularity-project.md` with the phase 5 bullet.

### Success criteria

#### Automated verification
- [x] `make check` is green, and the web build passes.
- [x] Playwright, two browser contexts A and B, with generate, grade and publish stubbed via `page.route` (no spend):
  1. As a guest in A, add a sample pack, practise 2 cards, finish a Rep session (pinned poses) and set the nickname.
  2. Sign up in A. The claim toast appears, and the Study home shows the same pack, due counts and history.
  3. In B, sign in. The pack appears with its source pages (citation opens the page), the review log effect (cards not due) holds, coach history shows the session, and the nickname is prefilled.
  4. Make a pack in B (stubbed). Reload A, and it is there.
  5. Sign out in A. The Study home is empty with the "Sign in" line.
  6. Take a shared quiz signed in from A and B. The board shows one attempt.
  7. Delete the account in B. Signing in fails, and the shared quiz still loads.

  No console errors; screenshots at 390×844.

#### Manual verification
- [ ] The owner tries it on a phone and a laptop with a real account.
- [ ] A Google account and an email account using the same address link together (`accountLinking`).

---

## Testing strategy

**Unit** (`packages/nodes`):
- `reconcileCards`;
- the Study export, pack and log schemas;
- `SYNCED_PREFS` filtering, as a pure helper in core.

**Server integration** (`app.request`, in-memory DB, fixed secret, capturing mailer, fake `StudyLlm`):
- the auth flows;
- `/api/me` authorization, where every route is checked for 401 when signed out and 404 for other users;
- claim idempotency;
- cascade on delete;
- `actorOf` dedupe;
- cross-device voice;
- the CSRF origin guard;
- body-size and pack-count limits.

**Browser** (Playwright, scratchpad, `playwright-core@1.58`, Chromium 1208): the Phase 3 and Phase 4 scripts above, at 390×844 and on desktop.

**Edge cases to cover:**
- a sign-in while a Practice run is in progress (the store switch happens on the next refresh, never mid-card);
- an expired session (401 means the store falls back to the signed-out state, with a toast);
- a claim with an empty local DB;
- a pack edited on two devices (last `updatedAt` wins; acceptable and documented);
- an email that is already registered;
- a reset token used twice.

## Performance considerations

- One session lookup per `/api/*` request. Better Auth's cookie cache (`session.cookieCache: { enabled: true, maxAge: 300 }`) avoids a DB hit on most requests. Turn it on, and note that revocation takes up to 5 minutes to apply.
- `GET /api/me/study` returns packs without the log. A pack's pages can reach 120k characters, so the list comes without pages (`pages: null` plus `hasPages`), and a pack's pages are fetched by the per-pack GET when it is opened.
- `study_cards_due (user_id, due)` index for the due count.

## Migration notes

- Two migrations: `0003` (auth tables) and `0004` (user columns and Study and prefs tables). All new columns are nullable, so existing rows stay valid. Existing guest data is untouched until its owner signs in and claims it.
- Rollback: the migrations are additive. Reverting the code leaves unused tables and columns, which is harmless.
- `make db-backup` before the first run on the owner's dev DB.

## References

- Study Packs MVP plan: `/home/robertwt7/.claude/plans/rustling-herding-llama-of-7516cebf-0aca-4ae3-b282-a840ed26ac4a.md`
- Research: `thoughts/shared/research/reports/Study Packs educational AI features.md` (COPPA, EU AI Act copy rules)
- Current identity: `apps/web/src/lib/keys.ts:19`, `apps/web/src/engine/engine.ts:73`, `apps/server/src/routes/coach.ts:22`
- Study store: `apps/web/src/coach/study/db.ts`
- Better Auth docs: Hono integration, drizzle adapter, email and password, Google, users and accounts (better-auth.com/docs). Option names were checked against the installed `better-auth@1.7.30` typings.
