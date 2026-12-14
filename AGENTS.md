# AGENTS.md

## The goal

The owner's brief (2026-12-13), in their words: *"build me something that pushes the web to the limit … crazy and extensible. Imagine we have all these open models where we can generate image, clone voice, and detect things with camera … something super crazy that I can use and share."* They asked for React, a monorepo with Hono as the backend and SQLite as the database, so it is simple to run and host.

What got built: **Singularity**, a full-screen WebGL camera playground. Every AI power is a **node**; a wired graph of nodes is a **ritual**; any ritual can be shared as a short link that runs on the visitor's own camera.

Then the owner asked for something people use every day, not just spectacle. They picked three **coaches** (Rep Coach, Speaking Coach, Pulse), each a full-screen tool at `/app/coach/<id>` with per-browser history, then three more everyday tools on the newest web tech (Desk Guardian, Live Translator, Hands-free). Rep Coach adds challenge links (`/c/<slug>`) with a leaderboard.

The seventh tool is **Study Packs** (`/app/coach/study`). It turns your own PDF, notes or page photos into retrieval practice where every question cites its page. Reviews run on an FSRS schedule in the browser, and any pack can be shared as a class quiz link (`/s/<slug>`). The research behind it is in `thoughts/shared/research/reports/Study Packs educational AI features.md`.

Every change is judged against three things:
- **Jaw-drop:** the first ten seconds must impress.
- **Extensible:** a new model or effect is one new node file.
- **Shareable:** a link must work for anyone, with no keys.

## Decisions the owner made

- **Hybrid compute.** Vision (MediaPipe) and all rendering run in the visitor's browser, so share links always work. Generation goes through the server's provider layer: `local` (the `services/gpu` sidecar on the owner's RTX 3080) or `fal`, picked per request.
- **SEO lives in `apps/landing` (Next.js).** The playground itself stays Vite under `/app`. Don't move the app into Next.
- **Work autonomously.** The owner asked for auto mode; make calls and report them.
- **Accounts are optional** (2026-12-14). Better Auth gives email and password, plus Google when `GOOGLE_CLIENT_ID` is set. Everything still works signed out.
  - **Guests are device-only.** Signed in, the server is the source of truth: Study data (source pages included), coach history, `SYNCED_PREFS` and the cloned voice live under the user id. There is no offline sync engine.
  - **API keys and the owner token are never synced.**
  - **Every sign-in claims this browser's data** (`apps/web/src/lib/claim.ts` → `POST /api/me/claim`). Claiming is idempotent, so it runs on each sign-in and app start. Signing out leaves an empty guest.
  - **Sign-up needs a "13 or older" tick** (COPPA). No date of birth is stored, and under-13s use everything as guests.
  - **Deleting an account cascades** through every user-owned row. Published packs, challenges and rituals stay up with `user_id` NULL.

## Design calls made while building (changeable, but know why they exist)

- **Voice-clone consent is a hard guardrail.** A reference clip must be recorded live in the app while the person reads `CONSENT_LINE` (`packages/core/src/constants.ts`). The server rejects any other reference text, there is no upload path, and a voice is bound to the `x-client-id` of the browser that recorded it. Keep all three properties.
- **Public servers are gated by `OWNER_TOKEN`.** With it set, the server's own GPU and keys serve only requests carrying the token. Visitors bring their own keys, which live in localStorage and are sent per request as `x-fal-key` / `x-anthropic-key`.
- **Rituals are immutable.** Share always inserts a new row; remixes record `parent_slug`.
- **Claude default is `claude-opus-5-5`** (`LLM_MODEL` overrides), with `fallbacks: "default"` and low effort for short spoken replies (`apps/server/src/routes/llm.ts`). Read the claude-api skill before touching that file.
- **Coaches stay honest.** A half rep is never counted. No bpm is shown below the quality gate (`QUALITY_THRESHOLD` in `packages/nodes/src/lib/rppg.ts`). Coaches never upload video, and Pulse makes no medical claims. Desk Guardian nudges only after a bad posture is held 20 s (`POSTURE` in `lib/posture.ts`); gestures fire only for one settled hand (`GESTURE` in `lib/gestures.ts`). Mobile matters for coaches (phone on the floor for push-ups), so check them at 390×844.
- **Study Packs stay honest and private.** The owner decided on 2026-12-14:
  - generation and grading use Haiku 5.5 (`STUDY_MODEL`);
  - making or sharing a pack needs a BYO key or `OWNER_TOKEN`;
  - playing a shared link needs no key.

  Every generated item must quote its page verbatim. `buildItems` (`packages/nodes/src/lib/draft.ts`) drops any item whose quote is not found, and any MCQ whose options give the answer away; it never repairs them.

  Shared quizzes come without answers (`publicView`). The server scores the attempt and only then returns the answers. The board counts each browser's first attempt only, and attempts are pruned after 30 days. Three reports from different browsers hide an item.

  For guests, source text never leaves the browser except to Claude while the pack is generated. Cards, the review log and source pages live in IndexedDB (`apps/web/src/coach/study/local.ts`). Signed-in users' source pages are stored in their account (`study_packs`) and deleted with it. The study graph has no camera or mic nodes: keep voice and face nodes out of Study and its quizzes (COPPA).

  The copy says "practice", never "grading", "assessment" or "proctoring": the EU AI Act treats systems that evaluate learning outcomes as high-risk.
- **Look and feel.** The interface takes its accent colour from the camera (`--aura`, sampled in `engine.sampleAura`). Bricolage Grotesque is the only typeface. Each node category has one hue (`packages/ui/theme.css`). Keep the one bold move and keep everything else quiet.

## How the code is meant to grow

- **New capability → new node.** Write one `defineNode()` in `packages/nodes/src/nodes/` and add it to `BUILTIN_NODES`. Params are a zod schema with `.describe()` labels, and the inspector renders them automatically.
  - Buttons go in `actions`. Nodes stay free of React.
  - Return `false` from `onParams` when a param change needs a full re-create (for example resolution or particle density).
- **New model → provider method.** Add it to `Provider` in `apps/server/src/providers/types.ts`, implement it for `local.ts` and/or `fal.ts`, expose a route, and add the sidecar endpoint in `services/gpu/app.py`.
- **Values are in display space.** Landmarks and detection boxes are normalized 0..1 with y down and mirroring already applied. Map them to the scene with `frameToWorld()` (`packages/nodes/src/lib/fit.ts`), which also does the cover-fit crop the shaders use.
- **Slow work goes through `latestWins()`.** It allows one job in flight and keeps only the newest pending one. The frame loop must never wait on a model.
- **Shared resources come from services.** Cameras and the mic are memoized in `apps/web/src/engine/engine.ts`, so re-creating a node is cheap. Reach for `ctx.services`, not `getUserMedia`.
- **Built-in rituals are pure data** (`packages/nodes/src/rituals.ts`). The server seeds them, and a test validates every graph against the real registry.
- **A coach is a graph plus a screen.** The graph is pure data in `packages/nodes/src/coaches.ts`. The logic lives in nodes, backed by pure, tested libs (`lib/reps.ts`, `lib/align.ts`, `lib/delivery.ts`, `lib/rppg.ts`, `lib/posture.ts`, `lib/focus.ts`, `lib/gestures.ts`). The React screen in `apps/web/src/coach/` sets the graph in the store and reads outputs with `useNodeValue(nodeId, port)`. Put counting and measuring logic in the lib, never in the screen, so rituals can reuse it. Content (scripts, questions, recipes, languages) is pure data in `packages/nodes/src/content/`. Famous speeches must be public domain (US government works or published before 1929).
- **Screen logic that must survive a hidden tab subscribes to `engine.onTick`**, not React frames. Desk Guardian does this, and `engine.keepTicking(pipWindow)` drives ticks from its Document Picture-in-Picture window while the tab is hidden (the scene's requestAnimationFrame stops there).
- **Who is calling comes from `apps/server/src/identity.ts`.**
  - `userOf(c)` gives the signed-in user, set once per request by `sessionMiddleware`.
  - `clientOf(c)` gives the browser id.
  - `actorOf(c)` (`u:<id>` when signed in, else the browser) keys "one per person": quiz attempts, reports and per-caller rate limits.
  - Rows a person owns store `user_id` beside `client_id`. A guest's reads filter `user_id IS NULL`.
- **Signed-in data goes under `/api/me/*`** (`routes/me.ts`): `requireUser`, the `account` rate bucket, and an Origin guard on writes. Study logic both stores share (`reconcileCards`, `LocalPackSchema`, `cleanStudyExport`) lives in `packages/nodes/src/lib/studysync.ts`.
- **Study screens import `apps/web/src/coach/study/store.ts`**, which dispatches to `local.ts` (guest) or `remote.ts` (account). A failed account write is toasted and thrown, never kept locally. Signed in, the pack list comes without pages, so load a pack with `getPack` before showing citations.
- **A coach preference that should follow the account** is a key in `SYNCED_PREFS` (`packages/core/src/constants.ts`), read and written through `getPref`/`setPref` (`apps/web/src/lib/prefs.ts`), never through `localStorage` directly.
- **Schema change → migration.** Edit `apps/server/src/schema.ts`, run `make db-migration`, and commit the generated SQL in `apps/server/drizzle/`. The server migrates on start. Never edit a migration that has shipped; write a new one. `0000_baseline.sql` was hand-edited to `IF NOT EXISTS`, so databases created before migrations existed adopt the history.

## Gotchas

- **Pinned versions are deliberate.** TypeScript 5.9, Hono 4, Vite 7, Next 15, zod 3 API, React Flow 12, three 0.180 and `@hono/node-ws` **1.3.0** (1.3.2 needs node-server 2.x). Newer majors exist on npm; bump them on purpose, never as a side effect.
- **MediaPipe** `@mediapipe/tasks-vision@1.4.0` loads its wasm from the jsDelivr CDN and its models from storage.googleapis.com (`packages/nodes/src/lib/vision.ts`). The version string there must match `package.json`.
- **troika-three-text has no types.** `packages/nodes/src/troika.d.ts` supplies them via a triple-slash reference in `fx-text.ts`, so consumers like `apps/web` see them too.
- **Dev ports.** In dev the landing (:3000) rewrites `/api/*` to Hono (:8787), and the app's share links point at :3000 (`shareOrigin()` in `apps/web/src/lib/router.ts`). In production everything is one origin: Hono serves `/api` and `/app` and proxies the rest to Next (`LANDING_URL`).
- **Disk space.** The owner's disk had about 6 GB free, so `services/gpu` (torch + weights, about 12 GB) has only been dependency-resolved (`uv lock`), never installed or run. Its F5-TTS and diffusers calls are unverified on real hardware, and so is the `gpu` Docker profile.
- **Accuracy is synthetic-only.** Rep counting is tested on generated poses, pulse on generated skin-colour signals, posture on generated faces and gestures on generated hands (`packages/nodes/src/testing/`). None has been checked against a real body; ask the owner before retuning thresholds.
- **Chrome's built-in Translator** (`Translator.availability/create`, Chrome 138+ desktop) needs a click to download a language pack, so the translator screen calls `engine.services.translate.prepare()` straight from its Start button. Types for it and Document PiP live in `apps/web/src/types/browser-apis.d.ts`.
- **Don't touch on-device speech recognition yet.** `SpeechRecognition.available({processLocally})` and setting `processLocally` both crashed the Playwright Chromium tab outright, so it was removed. Speech still goes through Google in Chrome, and the screens say so.
- **Structured outputs need zod 4 schemas.** The SDK's `zodOutputFormat` (`@anthropic-ai/sdk/helpers/zod`) imports `zod/v4`. The LLM-facing schemas in `apps/server/src/study/llm.ts` therefore import `zod/v4`, which zod 3.25 ships, and the shared `PackSchema` stays on the zod 3 API and validates the result. Keep constraints such as `.int()` and `.min()` out of the LLM schemas: they turn into noisy descriptions.
- **`ts-fsrs` is pinned to 5.4.2.** Version 6 needs Node 24, and this repo runs Node 22. 5.x already implements FSRS-6.
- **pdf.js 6** (`pdfjs-dist`, pinned) is lazy-loaded with its worker in `apps/web/src/coach/pdf.ts`; one canvas can't run two renders, so `renderPage` serializes them.
- **Better Auth is pinned to 1.7.30** in `apps/server` and `apps/web`. It owns `/api/auth/*` and the `auth_*` tables (the prefix keeps them apart from our coach `sessions`). The drizzle adapter finds tables by model name, so `createAuth` passes the schema keyed `auth_user`, `auth_session` and so on.
  - Sessions use a 5-minute cookie cache, so a revoked or deleted session can still read as signed in on another device for up to 5 minutes. A write for a deleted user trips a foreign key, and `app.onError` turns that into a 401 `signed-out`.
  - Email links and OAuth callbacks are built from `BETTER_AUTH_URL`. Register `${BETTER_AUTH_URL}/api/auth/callback/google` with Google.
  - Client redirect targets (`redirectTo`, `callbackURL`) must be absolute app URLs (`appUrl()` in `apps/web/src/lib/auth.ts`). In dev the API is on :8787, and a relative path would land there.
  - The dev cookie is on `localhost` and spans ports. `TRUSTED_ORIGINS` adds origins beyond the dev ports.
  - With no `RESEND_API_KEY`/`MAIL_FROM`, reset links are printed to the server console as `[mail] … link=`.
  - Without `BETTER_AUTH_SECRET`, the secret is generated in `${DATA_DIR}/auth-secret`.
- **drizzle-kit drops `ON DELETE` from `ALTER TABLE … ADD … REFERENCES`.** After generating a migration that adds a foreign-key column, check the SQL and restore the action by hand before it ships (`0004_accounts_data.sql` needed this).
- **A running `pnpm dev` server applies a migration the moment it is generated**, because `tsx watch` restarts on the schema change. Fix the SQL before the server restarts, or roll the dev DB back (`make db-backup` first).
- **OG images need woff fonts.** `next/og` can't read woff2, so `apps/landing/lib/og-fonts.ts` reads Bricolage `.woff` from `@fontsource/bricolage-grotesque` at request time, relative to `process.cwd()` (apps/landing).

## Verifying a change

- `make` lists the everyday commands. `make check` (tests + typecheck) must stay green.
- To check visuals, drive the real app with `playwright-core` from the scratchpad (Chromium build 1208 is cached; use `playwright-core@1.58`), with the flags `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream --use-angle=swiftshader`. The fake camera shows a green test pattern. Software GL runs at about 2.5 fps, so give the particle intro 45 s or more.
- **Feed coaches synthetic input.** In dev, `window.__singularity` exposes `engine` and `poses` (from `@singularity/nodes/testing`). `engine.pin(nodeId, port, value)` overrides a node's output (pass `undefined` to release it), for example `pin('pose', 'landmarks', poses.pushupPose(90, 0))`, `pin('face', 'landmarks', poses.faceLandmarks({ width: 0.39 }))`, `pin('hands', 'landmarks', poses.handLandmarks(0.4, 0.5))` or `pin('stt', 'partial', 'good morning everyone')`. Stub `window.Translator` with `addInitScript` to test the translator. The test browser ticks at about 5 fps, too slow for real swipes, so pin `gestures.stats` events to test screen wiring.
- **Accounts in tests:** `apps/server/test/accounts.ts` gives `setupAccounts()` (in-memory DB, fixed secret, capturing mailer) and `browser(app)`, a per-browser cookie jar with its own IP and client id. In Playwright, read reset links from the server log, and run a separate server on a scratch `DATABASE_PATH` so test accounts never land in the dev DB.
- **Study Packs without spending.** Server tests inject a fake through `createApp({ studyLlm })`. In the browser, stub `/api/study/generate`, `/api/study/grade` and `POST /api/packs` with `page.route` and put a dummy key in localStorage `singularity.keys`. The sample packs (`/s/photosynthesis-basics`, `/s/constitution-article-1`) are seeded on start and need no key.
- To exercise the generation paths without GPU weights, run a mock sidecar on :8188 that echoes the JPEG back from `/image`, and start the server with `GPU_URL=http://127.0.0.1:8188`.
