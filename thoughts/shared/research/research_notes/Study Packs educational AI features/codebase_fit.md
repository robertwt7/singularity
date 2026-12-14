# Study Packs: codebase fit (what Singularity already has, what is new)

All sources are files in the repo at `/home/robertwt7/Development/singularity` (commit `1e0ac07`, 2026-12-14). Links are repo-relative and cite line numbers as `path:Lstart-Lend`. Effort figures are my estimates for one developer who knows the codebase. They are inferences, not measurements.

## Q0. Feature map: candidate Study Packs features against existing code, gaps and effort

### Takeaway
About a third of Study Packs is already in the repo: pdf.js loading, the streaming Claude route with image input, challenge-link and leaderboard mechanics, per-browser session history, browser TTS and STT, the gesture reader, the translate service, OG images and the sitemap. Two things the earlier report treats as existing are **not in the code**: an `ai.extract` abstraction and an on-device TTS layer. Built-in AI (Prompt API or Gemini Nano), OCR, DOCX/PPTX parsing, structured LLM output, spaced repetition and multiplayer rooms are all new. My overall estimate is about 4–6 weeks for everything below, or 2–3 weeks for a core of ingest, generate, quiz, challenge and OG.

### Cited Findings

| Feature | Reusable today (file:lines) | Gap (new code) | Effort (est.) |
|---|---|---|---|
| **PDF ingestion** | `openPdf` lazy-loads pdf.js 6 with its worker and loads files locally ([apps/web/src/coach/pdf.ts:L6-L10](apps/web/src/coach/pdf.ts)). `renderPage` serializes renders per canvas ([pdf.ts:L19-L47](apps/web/src/coach/pdf.ts)). Pinned `pdfjs-dist` 6.5.438 ([apps/web/package.json](apps/web/package.json)). Hands-free already opens a PDF from a file input ([apps/web/src/coach/HandsCoach.tsx:L267-L268, L345-L347](apps/web/src/coach/HandsCoach.tsx)) | pdf.ts only **renders** pages. There is no `getTextContent()` text extraction and no per-page text with page numbers for citations | 0.5 day |
| **Pasted text** | Hands-free "own recipe" textarea plus `splitSteps` pure lib ([HandsCoach.tsx:L322-L329](apps/web/src/coach/HandsCoach.tsx); [packages/nodes/test/content.test.ts:L46-L50](packages/nodes/test/content.test.ts)). Speaking Coach "own text" drafting ([apps/web/src/coach/SpeakCoach.tsx:L241-L251](apps/web/src/coach/SpeakCoach.tsx)) | A chunker or paragraph splitter for long notes | 0.5 day |
| **DOCX / slides (PPTX)** | none. A grep for `mammoth`, `docx`, `pptx` and `jszip` over apps/packages finds nothing | New deps (mammoth; JSZip plus XML for PPTX) behind lazy imports, like pdf.ts | 1.5–2 days |
| **Photo of a page or worksheet** | Camera service ([packages/nodes/src/services.ts:L40-L46](packages/nodes/src/services.ts)). `captureSquare` + `toBlob` ([packages/nodes/src/lib/capture.ts:L4-L21](packages/nodes/src/lib/capture.ts)). `/api/llm` accepts a base64 jpeg/png/webp image ([apps/server/src/routes/llm.ts:L9-L10, L30-L33](apps/server/src/routes/llm.ts)). `ai.llm` sends a 448 px square snapshot ([packages/nodes/src/nodes/ai.ts:L201-L206](packages/nodes/src/nodes/ai.ts)) | A 448 px centre square is too small for page text, so it needs a full-resolution still capture. There is no on-device OCR: nothing for tesseract/OCR in the repo | 1 day (Claude vision); +1–2 days for on-device OCR |
| **AI generation (flashcards, MCQ, explainers) with citations** | `/api/llm` streams plain text through the Anthropic SDK with BYO key ([llm.ts:L19-L62](apps/server/src/routes/llm.ts)). `askClaude` client helper ([apps/web/src/coach/api.ts:L76-L91](apps/web/src/coach/api.ts)) | No structured output (JSON schema), no citations, prompt ≤ 8,000 chars, max_tokens 2,048, `effort: 'low'`, and one fixed model (details in Q2). Needs a new generation route plus a pure, tested pack schema/validator lib | 3–5 days |
| **Quiz-taking screen** | Coach screen pattern: lazy chunk per screen ([apps/web/src/coach/CoachShell.tsx:L4-L11](apps/web/src/coach/CoachShell.tsx)). `CoachLayout` (`CoachTopBar`, `Segmented`, `formatTime`) is imported by SpeakCoach ([SpeakCoach.tsx:L22](apps/web/src/coach/SpeakCoach.tsx)). Also `useSpeech`, `useWakeLock` and `useVoiceCommand` ([apps/web/src/coach/hooks.ts:L30-L124](apps/web/src/coach/hooks.ts)) | The screen itself, plus a pure quiz-session lib (scoring, timing, streaks) | 3–4 days |
| **Spaced repetition + history** | `sessions` table keyed by `x-client-id` ([apps/server/src/schema.ts:L32-L49](apps/server/src/schema.ts)), routes ([apps/server/src/routes/coach.ts:L28-L56](apps/server/src/routes/coach.ts)), `streak`/`best` helpers ([api.ts:L60-L74](apps/web/src/coach/api.ts)), History modal with sparkline ([apps/web/src/coach/History.tsx:L5-L30](apps/web/src/coach/History.tsx)) | No SRS algorithm. The `kind` enum is closed. Per-card state does not fit (see Q1) | 2–3 days |
| **Challenge links + leaderboard for quizzes** | `challenges` / `challenge_attempts` tables, routes, client API, RepCoach flow, landing page, OG image (see Q1) | The schema is exercise-specific (`exercise`, `target`, `count`), so it needs a pack table and a quiz-attempt table | 2–3 days incl. landing |
| **Live multiplayer class mode** | `@hono/node-ws` 1.3.0 is wired in ([apps/server/src/app.ts:L4, L35](apps/server/src/app.ts); [apps/server/src/index.ts:L8-L15](apps/server/src/index.ts)) | The only WS route is a one-to-one img2img stream ([app.ts:L115-L186](apps/server/src/app.ts)). There are no rooms, broadcast, join codes or host/player screens | 5–8 days |
| **Read aloud** | `useSpeech().say()` via `speechSynthesis` ([hooks.ts:L30-L50](apps/web/src/coach/hooks.ts)). `speakInMyVoice` (cloned voice via `/api/voice/speak`, falls back to the browser voice) ([apps/web/src/coach/voice.ts:L11-L44](apps/web/src/coach/voice.ts)) | No on-device neural TTS. A grep for kokoro/transformers/webgpu finds nothing | 0.5 day using what exists |
| **Oral answer / explain-it-back + LLM grading** | Browser STT `speechRecognition()` ([hooks.ts:L86-L89](apps/web/src/coach/hooks.ts)). `audio.stt` node with browser/server engines ([packages/nodes/src/nodes/audio.ts:L75-L93](packages/nodes/src/nodes/audio.ts)). Speaking Coach question mode already sends a transcript to Claude for feedback ([SpeakCoach.tsx:L556-L566](apps/web/src/coach/SpeakCoach.tsx)) | A grading prompt and a parseable verdict, ideally structured output, with a pure lib that parses the verdict | 2–3 days |
| **Gesture answers / hands-free** | `createGestureReader` commands `next/prev/pinch/palm/confirm` plus a smoothed pointer ([packages/nodes/src/lib/gestures.ts:L10-L28, L56-L137](packages/nodes/src/lib/gestures.ts)). `vision.gestures` node emits `command`, `stats` ([packages/nodes/src/nodes/gestures.ts:L10-L49](packages/nodes/src/nodes/gestures.ts)). `handsCoachGraph` ([packages/nodes/src/coaches.ts:L166-L188](packages/nodes/src/coaches.ts)). Voice-word commands ([HandsCoach.tsx:L33, L113-L120](apps/web/src/coach/HandsCoach.tsx)) | No four-way A/B/C/D command (see Q4) | 2–3 days |
| **WebGL "PDF breaks into cards" intro** | `fx.particles` (GPU particle field from a `video` input, with an `energy` input) ([packages/nodes/src/nodes/fx-particles.ts:L122-L129](packages/nodes/src/nodes/fx-particles.ts)). `fx.text3d` (troika) ([packages/nodes/src/nodes/fx-text.ts:L55-L60](packages/nodes/src/nodes/fx-text.ts)). The image `FrameValue` shape with `kind: 'image'` and a texture is built in [ai.ts:L28](packages/nodes/src/nodes/ai.ts) | No card or plane-shatter effect and no node that emits a PDF page canvas as a frame | 1 day (page into particles); 3–5 days (real card shatter node) |
| **Translation** | `TranslateService.prepare/translate`: Chrome Translator on device, else Claude via `/api/llm` ([services.ts:L54-L64](packages/nodes/src/services.ts); [apps/web/src/engine/engine.ts:L98-L141](apps/web/src/engine/engine.ts)). `ai.translate` node ([packages/nodes/src/nodes/translate.ts:L13-L40](packages/nodes/src/nodes/translate.ts)) | Batch translation of a pack's fields; stored per language | 1–2 days |
| **Share / OG images** | `/c/[slug]` page + `opengraph-image.tsx` + `ogFonts` ([apps/landing/app/c/[slug]/opengraph-image.tsx:L1-L32](apps/landing/app/c/[slug]/opengraph-image.tsx); [apps/landing/lib/og-fonts.ts:L10-L18](apps/landing/lib/og-fonts.ts)) | A copy of that pattern for packs | 1 day |
| **SEO pages for public packs** | `/r/[slug]` is indexable with canonical/OG ([apps/landing/app/r/[slug]/page.tsx:L8-L20](apps/landing/app/r/[slug]/page.tsx)). Sitemap lists rituals and coaches ([apps/landing/app/sitemap.ts:L5-L12](apps/landing/app/sitemap.ts)). robots disallows `/api/` and `/app/` ([apps/landing/app/robots.ts:L4-L6](apps/landing/app/robots.ts)) | A public pack page, listing API, sitemap entries and moderation | 2–3 days (+ moderation) |

- The earlier report's `ai.extract`, `doc.read` and `privacy.redact` are described as "new nodes" there ([thoughts/shared/research/reports/Everyday AI beyond camera and voice.md:L82](thoughts/shared/research/reports/Everyday%20AI%20beyond%20camera%20and%20voice.md)), but no node with those types exists. The node files are only `ai.ts, audio.ts, desk.ts, fitness.ts, fx-*.ts, gestures.ts, input.ts, output.ts, pulse.ts, speech.ts, transform.ts, translate.ts, vision.ts` (repo file list under `packages/nodes/src/nodes/`), and the exported node types are `ai.imagegen`, `ai.llm`, `ai.voice`, `ai.translate` etc. ([ai.ts:L76, L177, L297](packages/nodes/src/nodes/ai.ts); [translate.ts:L14](packages/nodes/src/nodes/translate.ts)).
- The only browser built-in AI typed and used is the **Translator API**, plus Document PiP ([apps/web/src/types/browser-apis.d.ts:L3-L27](apps/web/src/types/browser-apis.d.ts)). A grep for `LanguageModel`, `Summarizer`, `gemini` and `nano` across `apps` and `packages` source returns nothing.
- Provider methods are only `image`, `stt` and `speak` ([apps/server/src/providers/types.ts:L22-L26](apps/server/src/providers/types.ts)). LLM calls do not go through the provider layer. They live in `llm.ts` and call Anthropic directly ([llm.ts:L1, L35](apps/server/src/routes/llm.ts)).

### Inferences
- The "two to three weeks" in the earlier report ([Everyday AI…md:L112](thoughts/shared/research/reports/Everyday%20AI%20beyond%20camera%20and%20voice.md)) is plausible for a core loop: PDF/paste ingest, Claude-backed generation with page citations, quiz screen, challenge link and OG. It is not plausible for the whole candidate list. Multiplayer, Nano, OCR, DOCX/PPTX, SRS and the WebGL intro each add days.
- The cheapest jaw-drop intro is to render page 1 of the PDF to a canvas, wrap it as an image `FrameValue` and wire it to `fx.particles.video` with an `energy` pulse. Every part except the small "page as frame" emitter exists. Whether `fx.particles` handles a still image FrameValue identically to video was not verified.

### Gaps
- I did not run the app or the tests (constraint), so runtime behaviour, such as `fx.particles` with a still image, is inferred from code only.
- No measurements of Claude quiz quality or Gemini Nano quality exist in the repo.

## Q1. How challenge links, leaderboards and history work today, and can they be generalised from reps to quiz scores?

### Takeaway
Challenges and history are simple, well-tested SQLite tables behind small Hono routes, keyed by the browser's `x-client-id`. They generalise in spirit but not in shape. `challenges` hard-codes `exercise`/`target`, attempts rank by `count` only, and the `/c/<slug>` route is wired straight to RepCoach. Quizzes need new tables, or a generalising migration, plus a new route kind. History is **server-side** rows per browser id, not localStorage, and its limits (200 rows, 20 KB JSON, closed `kind` enum) suit "one quiz run" summaries but not per-card spaced-repetition state.

### Cited Findings
**Schema and migrations**
- `challenges(id, slug unique, exercise, target, name, client_id, created_at)` ([apps/server/src/schema.ts:L51-L59](apps/server/src/schema.ts)).
- `challenge_attempts(challenge_slug → challenges.slug ON DELETE CASCADE, name, count, form_score, created_at)` with index `(challenge_slug, count)` ([schema.ts:L61-L74](apps/server/src/schema.ts)). It shipped as migration `0001_coaches.sql` ([apps/server/drizzle/0001_coaches.sql:L1-L35](apps/server/drizzle/0001_coaches.sql)).
- `sessions(client_id, kind enum['reps','speech','pulse','desk','translate','hands'], detail, value, score 0-100, duration_ms, data json, created_at)` ([schema.ts:L31-L49](apps/server/src/schema.ts)). In SQL, `kind` is a plain `text` column ([0001_coaches.sql:L23-L33](apps/server/drizzle/0001_coaches.sql)), so the enum is enforced only in TypeScript and zod.
- Schema changes follow AGENTS.md: edit `schema.ts`, run `make db-migration`, commit the SQL, and never edit a shipped migration ([AGENTS.md "Schema change → migration"](AGENTS.md)).

**Routes**
- `POST /api/challenges` validates `{exercise ∈ EXERCISE_IDS, target 1..10000, name 1..24 chars}` and returns a slug of 8 characters from a 31-character alphabet ([apps/server/src/routes/coach.ts:L9-L11, L62-L71](apps/server/src/routes/coach.ts)).
- `GET /api/challenges/:slug` returns the challenge and the top 20 attempts ordered by `count desc, createdAt` with `beat = count > target` ([coach.ts:L73-L91](apps/server/src/routes/coach.ts)).
- `POST /:slug/attempts` takes `{name, count 0..10000, formScore?}`, with no auth and no dedupe ([coach.ts:L93-L103](apps/server/src/routes/coach.ts)).
- Sessions: `GET /api/sessions?kind=` returns this browser's latest 200 rows. `POST` validates against `sessionSchema` and **drops `data` larger than 20,000 chars** ([coach.ts:L13-L20, L28-L56](apps/server/src/routes/coach.ts)).
- Writes share the `write` bucket: 0.2/s with a burst of 10, **per IP** ([apps/server/src/ratelimit.ts:L7-L13](apps/server/src/ratelimit.ts); [coach.ts:L43, L65, L94](apps/server/src/routes/coach.ts)). The IP comes from `x-forwarded-for` or the connection ([app.ts:L41-L49](apps/server/src/app.ts)).
- The client id is a `crypto.randomUUID()` in localStorage `singularity.clientId`, sent as `x-client-id` on every API fetch ([apps/web/src/lib/keys.ts:L19-L26](apps/web/src/lib/keys.ts); [engine.ts:L69-L77](apps/web/src/engine/engine.ts)).
- Tests cover per-browser session isolation, challenge creation and ranking, and rejection of bad input ([apps/server/test/coach.test.ts:L21-L56](apps/server/test/coach.test.ts)).

**Client**
- `listSessions`, `saveSession`, `getChallenge`, `createChallenge` and `postAttempt`, plus a nickname kept in localStorage `singularity.name` ([apps/web/src/coach/api.ts:L26-L53](apps/web/src/coach/api.ts)).
- RepCoach loads a challenge by slug and makes the goal `target + 1`. It creates a link `${shareOrigin()}/c/${slug}` and copies it to the clipboard, posts an attempt and refreshes the board ([apps/web/src/coach/RepCoach.tsx:L47-L84, L484-L506](apps/web/src/coach/RepCoach.tsx)).
- The router maps `/c/<slug>` to `{kind:'challenge'}` ([apps/web/src/lib/router.ts:L18-L19](apps/web/src/lib/router.ts)). CoachShell always renders `RepCoach` for it ([apps/web/src/coach/CoachShell.tsx:L19](apps/web/src/coach/CoachShell.tsx)).
- Share links point at the landing: `:3000` in dev, same origin in production ([router.ts:L46-L48](apps/web/src/lib/router.ts)).

**Landing**
- `/c/[slug]` server-renders the brag line and a top-10 board, with an "Accept the challenge" link into `${APP_URL}/c/${slug}`. It is `robots: { index: false }` ([apps/landing/app/c/[slug]/page.tsx:L8-L67](apps/landing/app/c/[slug]/page.tsx)).
- The OG image renders the target number in huge Bricolage type ([opengraph-image.tsx:L10-L32](apps/landing/app/c/[slug]/opengraph-image.tsx)).
- The brag copy depends on `EXERCISES` ([apps/landing/app/c/[slug]/copy.ts:L1-L9](apps/landing/app/c/[slug]/copy.ts)). The landing's `Challenge` type and `getChallenge` revalidate every 20 s ([apps/landing/lib/api.ts:L74-L90](apps/landing/lib/api.ts)).

### Inferences
- **Generalising:** the cleanest path is to keep `challenges` untouched and add `packs` (immutable, like rituals: slug, title, pack JSON, source metadata, parent_slug, client_id, created_at) and `pack_attempts` (pack_slug, name, score, correct, total, duration_ms, created_at). Ranking would be score desc, then time asc. Overloading `challenges.exercise` with a pack id would break `brag()` and the RepCoach assumption in CoachShell.
- **Per-IP write limit vs classrooms:** a class behind one school NAT IP shares a burst of 10 and then one write every 5 s. Thirty students submitting at once would mostly get 429 "Slow down a little." Quiz attempts need their own bucket, or a key of IP plus client id.
- **SRS state:** with 200 rows and 20 KB of `data`, the sessions table can hold run summaries such as "quiz X: 8/10". Per-card schedules (ease, interval, due) for hundreds of cards should live client-side (localStorage or IndexedDB) or in a new `card_reviews` table keyed by client id, pack slug and card id. Adding `'quiz'` to the `kind` enum touches `schema.ts:L37`, `coach.ts:L14` and `api.ts:L3`, and AGENTS.md requires running the migration step even where SQL may not change.
- Attempts can be posted for any score without proof. That is the same trust model as reps, but quiz scores are easier to fake. It is acceptable for a casual leaderboard.

### Gaps
- Whether drizzle-kit emits SQL for a TS-only enum change was not tested, because I did not run `make db-migration`.

## Q2. What does the LLM route support, and is there any browser built-in AI integration?

### Takeaway
`/api/llm` is a single-turn, plain-text **streaming** proxy to Anthropic. It supports one optional image, a BYO key via header and a per-IP rate limit. It has **no** structured output or JSON schema, no citations, no document input, no per-request model choice and no multi-turn, and its input cap of 8,000 chars is too small for a chapter. The only browser built-in AI in use is Chrome's **Translator** API. There is no Prompt API or Gemini Nano code.

### Cited Findings
- Request body: `system ≤ 4000`, `prompt 1..8000` chars, optional `image ≤ 2,000,000` chars as a data URL ([apps/server/src/routes/llm.ts:L6-L11](apps/server/src/routes/llm.ts)). Only `image/jpeg|png|webp` base64 is accepted ([llm.ts:L31-L32](apps/server/src/routes/llm.ts)).
- Model: one server-wide `opts.model` from `LLM_MODEL`, default `claude-opus-5-5` ([apps/server/src/config.ts:L34](apps/server/src/config.ts); [app.ts:L234-L241](apps/server/src/app.ts)). There is no per-request model field.
- Call: `client.beta.messages.stream({ model, max_tokens: 2048, output_config: { effort: 'low' }, system, messages: [one user turn], fallbacks: 'default' when model in FALLBACK_MODELS })` ([llm.ts:L13-L14, L41-L48](apps/server/src/routes/llm.ts)).
- Default system prompt: "the voice inside Singularity… one to three short, vivid sentences… No markdown" ([llm.ts:L16-L17](apps/server/src/routes/llm.ts)).
- Output: raw text deltas streamed as `text/plain`. Refusals append `[the oracle declines]`. Errors are written **into the stream body** as bracketed text, not as HTTP status codes ([llm.ts:L38-L60](apps/server/src/routes/llm.ts)).
- Keys: `x-anthropic-key` header, else the server key only for the owner (`OWNER_TOKEN` gate). With no key, the route returns 402 `needs-key` ([apps/server/src/access.ts:L18-L26, L38-L42](apps/server/src/access.ts); [llm.ts:L23-L24](apps/server/src/routes/llm.ts)). `/api/capabilities` reports `llm: 'anthropic' | null` and `llmModel` ([app.ts:L74-L87](apps/server/src/app.ts)).
- Rate limit: `llm` bucket 0.5/s, burst 6, per IP ([ratelimit.ts:L11](apps/server/src/ratelimit.ts); [app.ts:L239](apps/server/src/app.ts)).
- Client: `askClaude(prompt, system, onText)` streams and returns the full text, or `null` on 402 or failure ([apps/web/src/coach/api.ts:L76-L91](apps/web/src/coach/api.ts)). The `ai.llm` node uses `latestWins` and an optional camera snapshot ([packages/nodes/src/nodes/ai.ts:L176-L237](packages/nodes/src/nodes/ai.ts)).
- Server SDK: `@anthropic-ai/sdk ^1.20.0` ([apps/server/package.json:L15](apps/server/package.json)).
- AGENTS.md: "Read the claude-api skill before touching that file" ([AGENTS.md, Design calls](AGENTS.md)).
- Built-in AI: `Translator.availability/create` is declared and used ([browser-apis.d.ts:L10-L27](apps/web/src/types/browser-apis.d.ts); [engine.ts:L107-L131](apps/web/src/engine/engine.ts)). Nothing for `LanguageModel` or `Summarizer` (grep, no hits).

### Inferences
- Study Pack generation should be a **new route** (for example `POST /api/study/generate`), not a change to `/api/llm`, which is tuned for short spoken replies. It needs:
  - larger input (page-tagged text of roughly 70k+ chars for a 20-page chapter, by the earlier report's ~17k-token figure);
  - higher `max_tokens`;
  - a schema-constrained JSON output validated with zod on the server;
  - a cheaper model choice (the report assumes Haiku 5.5);
  - a non-stream or NDJSON response, with errors as HTTP statuses.
- Citations: the earlier report notes that Claude's Citations feature can't combine with structured outputs ([Everyday AI…md:L154](thoughts/shared/research/reports/Everyday%20AI%20beyond%20camera%20and%20voice.md)). A simpler approach that fits this codebase is to send page-numbered chunks, require `page` and `quote` fields per item in the schema, and verify each quote against the extracted page text in a pure, tested lib. That makes citations checkable offline.
- A Prompt API (Nano) path would be a new service on `AppServices` (like `translate`), plus types in `browser-apis.d.ts`. AGENTS.md's warning about on-device speech crashing Playwright Chromium suggests guarding any new on-device API carefully in tests.
- The `llm` bucket (burst 6 per IP) also affects classrooms if every student generates or gets graded from one IP.

### Gaps
- The exact structured-output parameter shape for SDK 1.20 / Opus 5.5 / Haiku 5.5 was not checked; the claude-api skill must be read before implementation.

## Q3. What voice, TTS and STT services exist, and how do the coaches use them?

### Takeaway
There are three voice paths:
- **Browser `speechSynthesis`:** instant and offline; coaches use it for spoken cues.
- **Server voice cloning (F5-TTS via the GPU sidecar or fal):** bound to a consent recording; unverified on real hardware.
- **STT:** browser Web Speech by default, with a server Whisper path.

Speaking Coach already runs the full "answer a question out loud, transcribe, Claude feedback, hear the improved version" loop that explain-it-back needs.

### Cited Findings
- `useSpeech()` speaks through `SpeechSynthesisUtterance` (rate 1.08). It has an on/off toggle stored in localStorage `singularity.coachVoice` and per-line cooldowns ([apps/web/src/coach/hooks.ts:L27-L51](apps/web/src/coach/hooks.ts)).
- `speakInMyVoice` uses the cloned voice via `/api/voice/speak` when `canClone`, otherwise the browser voice ([apps/web/src/coach/voice.ts:L11-L44](apps/web/src/coach/voice.ts)).
- The server checks the voice belongs to the `x-client-id` and limits text to 600 chars ([app.ts:L217-L232](apps/server/src/app.ts)). Voices can only be created from the exact `CONSENT_LINE` ([app.ts:L202-L215](apps/server/src/app.ts)).
- STT: `speechRecognition()` returns the Web Speech constructor ([hooks.ts:L86-L89](apps/web/src/coach/hooks.ts)). `useVoiceCommand(words, onHit)` matches keywords continuously ([hooks.ts:L91-L124](apps/web/src/coach/hooks.ts)). The `audio.stt` node has `engine: auto|server|browser`; the server engine uses a VAD and posts to `/api/stt` (Whisper on the sidecar or fal) ([packages/nodes/src/nodes/audio.ts:L75-L93, L148-L162](packages/nodes/src/nodes/audio.ts); [app.ts:L188-L200](apps/server/src/app.ts)).
- Speaking Coach uses the graph `mic → audio.stt(browser) → audio.delivery`, plus `vision.face` gaze ([packages/nodes/src/coaches.ts:L68-L91](packages/nodes/src/coaches.ts)). Its "question" mode builds a Claude prompt containing the question, the pace and filler metrics and the transcript. It asks for three improvements and a "Tighter version:", which can be heard via `speakInMyVoice` ([SpeakCoach.tsx:L556-L575](apps/web/src/coach/SpeakCoach.tsx)). Questions are content data (`QUESTIONS`, ten per group) ([packages/nodes/test/content.test.ts:L23-L25](packages/nodes/test/content.test.ts)).
- Hands-free uses the voice words `next/back/repeat/timer` and speaks steps ([HandsCoach.tsx:L33, L113-L120, L426](apps/web/src/coach/HandsCoach.tsx)). Live Translator uses `mic → audio.stt(browser, locale) → ai.translate` ([coaches.ts:L145-L164](packages/nodes/src/coaches.ts)).
- AGENTS.md: on-device speech recognition (`processLocally`) crashed Playwright Chromium and was removed. Speech goes through Google in Chrome and the screens say so ([AGENTS.md, Gotchas](AGENTS.md)). The GPU sidecar (F5-TTS, Whisper) has never been installed or run ([AGENTS.md, Gotchas "Disk space"](AGENTS.md)).

### Inferences
- **Read aloud:** `useSpeech().say` works today at zero cost. The cloned-voice path adds the "hear it in my voice" moment but depends on the unverified sidecar or a fal key. The "on-device TTS layer" in the earlier report is a proposal only.
- **Explain-it-back:** copy the SpeakCoach question-mode flow, but ask Claude for a structured verdict (`correct | partial | wrong`, missing points, citation page) and parse it in a pure lib. The grading parser, not the screen, is the testable part, and per AGENTS.md "logic lives in the lib".
- Browser STT sends audio to Google in Chrome, so this needs the same disclosure the existing screens make. That matters for minors.

### Gaps
- No STT accuracy data on real voices exists in the repo; AGENTS.md says accuracy work is synthetic only.

## Q4. How do the gestures lib and the Hands-free screen work, and could they answer A/B/C/D?

### Takeaway
The gesture reader turns one settled hand into five deliberate commands (`next`, `prev`, `pinch`, `palm`, `confirm`) plus a smoothed index-finger pointer. True/false or two-option answers map onto swipes directly. A/B/C/D needs a small addition: pointer position over four on-screen quadrants with pinch or thumbs-up to confirm (all inputs already exist), or a new finger-count classifier in the pure lib.

### Cited Findings
- `Command = 'next' | 'prev' | 'pinch' | 'palm' | 'confirm'`. The snapshot carries `command`, `pointer {x,y}` (One-Euro filtered), `pointing` and `hold` 0..1 ([packages/nodes/src/lib/gestures.ts:L10-L28](packages/nodes/src/lib/gestures.ts)).
- Tunables in `GESTURE`: settle 300 ms, swipe travel 0.18 within 250 ms, cooldown 700 ms, rebound 1,200 ms, pinch on 0.8 / off 0.5, palm hold 800 ms, thumb hold 400 ms ([gestures.ts:L30-L47](packages/nodes/src/lib/gestures.ts)).
- Only exactly one hand gives commands ([gestures.ts:L76-L80](packages/nodes/src/lib/gestures.ts)).
- Swipe direction: palm moving to smaller x on the mirrored screen means `next` ([gestures.ts:L88-L108](packages/nodes/src/lib/gestures.ts)).
- A pinch fires once and re-arms when the fingers part ([gestures.ts:L110-L116](packages/nodes/src/lib/gestures.ts)). Open_Palm fires `palm` and Thumb_Up fires `confirm` after a still hold ([gestures.ts:L118-L133](packages/nodes/src/lib/gestures.ts)).
- The `vision.gestures` node emits `command`, a `fired` trigger, `pointing`, `hold` and `stats` with a numbered `event` so screens never miss a command ([packages/nodes/src/nodes/gestures.ts:L15-L48](packages/nodes/src/nodes/gestures.ts)).
- `vision.hands` outputs `landmarks`, `pinch`, `gesture` (MediaPipe category names joined with " + ") and `count`. `count` is the number of hands, `points.length` ([packages/nodes/src/nodes/vision.ts:L19-L24, L43-L58](packages/nodes/src/nodes/vision.ts)).
- HandsCoach routes every hand and voice command through one handler ([HandsCoach.tsx:L95-L120](apps/web/src/coach/HandsCoach.tsx)). It reads `gestures.stats` via `useNodeValue` at 30 Hz ([HandsCoach.tsx:L102](apps/web/src/coach/HandsCoach.tsx)). Slides mode passes `stats.pointer` as a laser pointer when `pointing` ([HandsCoach.tsx:L190-L191](apps/web/src/coach/HandsCoach.tsx)).
- Test helpers: `handLandmarks` generators in `packages/nodes/src/testing/hands.ts` ([packages/nodes/src/testing/index.ts:L1-L3](packages/nodes/src/testing/index.ts)). There is a gesture test file at `packages/nodes/test/gestures.test.ts`. In dev, `engine.pin()` overrides any node output ([apps/web/src/engine/engine.ts:L259-L262](apps/web/src/engine/engine.ts); AGENTS.md "Feed coaches synthetic input").
- AGENTS.md: "gestures fire only for one settled hand", and the test browser ticks at about 5 fps, which is too slow for real swipes, so screens are tested by pinning `gestures.stats` events ([AGENTS.md](AGENTS.md)).

### Inferences
- **A/B/C/D via pointer-quadrant + confirm:** this reuses existing outputs only (`pointer`, `pointing`, `pinch`/`confirm`), but the quadrant hit-testing should be a pure function in a lib (for example `lib/answer.ts`) with tests, not screen code.
- **Finger-count (1–4 fingers = A–D):** this needs a new classifier over the 21 landmarks, held stable for N ms like the palm hold, added to `gestures.ts` or a sibling lib and tested with the `handLandmarks` generators. It is more "jaw-drop" for a class but riskier, since AGENTS.md says to ask the owner before retuning thresholds, and accuracy is synthetic-only.
- A gesture-answered quiz would reuse `handsCoachGraph` as-is ([coaches.ts:L169-L188](packages/nodes/src/coaches.ts)).

### Gaps
- No real-hand accuracy data for gestures, and no data for finger counting at all.

## Q5. Is there WebSocket infrastructure, and what is it used for?

### Takeaway
Yes. `@hono/node-ws` 1.3.0 is installed and injected into the Node server, but it serves exactly one purpose: a per-connection realtime img2img stream. There is no room, broadcast or presence logic. Live class mode needs a new WS route and an in-memory room manager, which works because the server is a single Node process.

### Cited Findings
- `createNodeWebSocket({ app })` gives `upgradeWebSocket`, and `injectWebSocket(server)` is called after `serve` ([apps/server/src/app.ts:L4, L35, L261](apps/server/src/app.ts); [apps/server/src/index.ts:L8-L15](apps/server/src/index.ts)).
- The version is pinned on purpose: `@hono/node-ws` **1.3.0**, because 1.3.2 needs node-server 2.x ([apps/server/package.json:L17](apps/server/package.json); [AGENTS.md, Gotchas](AGENTS.md)).
- `/api/gen/stream` protocol: the client sends a JSON `config` message carrying its credentials, because browsers can't set WS headers. It then sends binary JPEG frames, and the server keeps one in flight plus the newest pending frame ([app.ts:L115-L186](apps/server/src/app.ts)).
- Client side: `api.wsUrl(path)` and `api.credentials()` exist on the services ([packages/nodes/src/services.ts:L31-L38](packages/nodes/src/services.ts); [engine.ts:L79-L86](apps/web/src/engine/engine.ts)). `ai.imagegen` opens a socket to it ([ai.ts:L39-L72](packages/nodes/src/nodes/ai.ts)).
- Production is one origin, with Hono serving `/api` and `/app` and proxying the rest to Next ([app.ts:L245-L259](apps/server/src/app.ts)), so WS upgrades reach Hono directly. In dev, the app talks to Hono through `API`/`wsUrl` ([engine.ts:L79-L82](apps/web/src/engine/engine.ts)).

### Inferences
- Class mode needs:
  - `GET /api/class/ws` with `upgradeWebSocket`;
  - a `Map<roomCode, Room>` holding host socket, players, current question and answers;
  - a short join code;
  - a host screen (big display, QR code) and a phone screen.
- The question/answer/score state machine should be a pure lib (for example `lib/classroom.ts`) with tests, so it is testable without sockets. Rooms are ephemeral and in memory, so a restart drops live games, which is acceptable for a classroom session.
- Rate limiting must be per room or per socket, not per IP, because one school IP is shared.
- I estimate 5–8 days. This is the largest single new piece.

### Gaps
- How the Hono→Next proxy handles WS upgrade paths outside `/api` was not checked; a class route should stay under `/api/` to be safe.

## Q6. How are coaches registered and routed, and where should a "Study" tool live?

### Takeaway
Coaches are registered as pure data in `COACHES` (id union plus info) and their graphs in `coaches.ts`. The router accepts `/coach/<id>` only for known ids, and CoachShell lazy-loads one chunk per screen. A Study tool fits cleanly as a new coach id (`study`), which gets the sitemap entry and the `/app/coach/study` URL for free, plus a **new route kind** for packs (for example `/s/<slug>`), because `/c/<slug>` is hard-wired to RepCoach.

### Cited Findings
- `CoachId` union and `COACHES` list with title, tagline and description ([packages/nodes/src/coaches.ts:L16-L33](packages/nodes/src/coaches.ts)). Graph builders plus `*_NODES` id maps that screens read from ([coaches.ts:L35-L188](packages/nodes/src/coaches.ts)).
- The router validates coach ids against `COACHES` ([apps/web/src/lib/router.ts:L1-L22](apps/web/src/lib/router.ts)). The `Route` union is `ritual | new | coach | challenge` ([router.ts:L3-L7](apps/web/src/lib/router.ts)).
- App: `coach` and `challenge` routes render `CoachShell` instead of the Gate, Hud and Dock ([apps/web/src/App.tsx:L24, L68-L76](apps/web/src/App.tsx)). Coach screens set their own graph ([App.tsx:L38-L44](apps/web/src/App.tsx)); for example, RepCoach writes `useStore.getState().set({ graph: … })` and calls `engine.apply` ([RepCoach.tsx:L92-L100](apps/web/src/coach/RepCoach.tsx)).
- CoachShell lazy-loads each coach chunk, and its `switch` over `route.coach` must gain a case ([CoachShell.tsx:L4-L34](apps/web/src/coach/CoachShell.tsx)).
- The sitemap maps every `COACHES` entry to `/app/coach/<id>` ([apps/landing/app/sitemap.ts:L10](apps/landing/app/sitemap.ts)). robots disallows `/app/` ([robots.ts:L5](apps/landing/app/robots.ts)), so those sitemap URLs conflict with robots. This is an existing inconsistency.
- Screens read node outputs with `useNodeValue(nodeId, port, hz)` ([apps/web/src/coach/hooks.ts:L4-L25](apps/web/src/coach/hooks.ts)). Logic that must survive a hidden tab uses `engine.onTick` / `keepTicking` ([engine.ts:L206-L248](apps/web/src/engine/engine.ts)).
- AGENTS.md: "A coach is a graph plus a screen… Put counting and measuring logic in the lib, never in the screen… Content … is pure data in `packages/nodes/src/content/`" ([AGENTS.md, "How the code is meant to grow"](AGENTS.md)).

### Inferences
- **Recommended placement:**
  - `CoachId` gains `'study'` and `COACHES` gains an entry.
  - `studyCoachGraph({ camera?: boolean, voice?: boolean })` composes the existing nodes. A minimal stage handles the intro, `hands → gestures` covers gesture answers and `mic → stt` covers oral answers.
  - The screen is `apps/web/src/coach/StudyCoach.tsx`, a lazy chunk.
  - A new `Route` kind `{ kind: 'pack'; slug }` for `/s/<slug>` plays or challenges a pack.
- A Study tool is less camera-centric than the other coaches. Most of its logic (parsing, chunking, schema validation, quote verification, scoring, SRS scheduling, grading-verdict parsing, A/B/C/D hit-testing, class state machine) is not per-frame node logic. Following the rule "logic lives in pure tested libs", these belong in `packages/nodes/src/lib/` (or a new `packages/study` if the owner prefers), with tests in `packages/nodes/test/`.
- Nodes are only needed where a ritual could reuse them, for example a `doc.read` or `ai.extract` node, or an `fx.cards` effect.
- A heavier option is a top-level `/study` app route outside CoachShell, with its own layout. That breaks the established "tool = coach" pattern, and AGENTS.md says not to move the app into Next. I would not recommend it.

### Gaps
- Whether the owner wants Study as "a coach" in the product sense (the COACHES list shows on the gallery and landing) is a product call.

## Q7. Which content-as-data and test patterns apply?

### Takeaway
Content is typed TypeScript data with ids, groups and helpers, exported from `@singularity/nodes` and guarded by vitest invariants. Graph and ritual data is validated against the real registry. Synthetic-input generators live in `packages/nodes/src/testing`. Built-in sample packs and the pack schema slot straight into these patterns.

### Cited Findings
- `content/speaking.ts` defines `Script { id, title, group, difficulty, source?, text }`, `SCRIPT_GROUPS` and `SCRIPTS`. Its header states the public-domain rule for famous speeches ([packages/nodes/src/content/speaking.ts:L1-L28](packages/nodes/src/content/speaking.ts)). Also `content/recipes.ts` and `content/languages.ts` (repo file list).
- These are re-exported from the package index along with selected lib types ([packages/nodes/src/index.ts:L34-L48](packages/nodes/src/index.ts)).
- Content tests check unique ids, minimum lengths, groups populated, famous speeches carrying a source, a stable script of the day and parser cases for `splitSteps` ([packages/nodes/test/content.test.ts:L1-L50](packages/nodes/test/content.test.ts)).
- Test files exist per lib: `reps`, `rppg`, `posture`, `focus`, `gestures`, `speech`, plus `rituals.test.ts`, which validates every built-in graph against the registry (repo file list; [AGENTS.md "Built-in rituals are pure data"](AGENTS.md)).
- Synthetic generators: `poses`, `faces` and `hands` ([packages/nodes/src/testing/index.ts:L1-L3](packages/nodes/src/testing/index.ts)). In dev these are exposed via `window.__singularity` together with `engine.pin` (AGENTS.md "Feed coaches synthetic input").
- Server routes are tested with `app.request` against a real database ([apps/server/test/coach.test.ts:L19-L56](apps/server/test/coach.test.ts)).

### Inferences
- **`content/study.ts`:** a few built-in sample packs on public-domain or original material (by the same rule as speeches) give a keyless demo and a `/s/<slug>` seed. Tests would check unique card ids, four distinct MCQ options with exactly one correct, and that every citation page is in range.
- **`lib/pack.ts`:** a zod `PackSchema` shared by server validation, client rendering and the landing, like `EXERCISES` is shared via `@singularity/core`.
- **`lib/srs.ts`:** a pure scheduler with deterministic date tests, like `scriptOfTheDay`.
- **`lib/grade.ts`:** verdict parsing.
- **`lib/cite.ts`:** quote-to-page verification.
- **`testing/docs.ts`:** synthetic page-text fixtures.
- A `rituals.test`-style test should validate `studyCoachGraph` against the registry.

### Gaps
- None material.

## Q8. What landing (Next.js) OG image and SEO setup could host public pack pages?

### Takeaway
The landing already has every ingredient for public pack pages:
- server-rendered dynamic routes that fetch the Hono API with ISR revalidation;
- per-slug `generateMetadata` with canonical, OpenGraph and Twitter cards;
- `next/og` images in Bricolage;
- a sitemap built from API listings;
- a robots file.

A `/s/[slug]` (or `/p/[slug]`) page is a near-copy of `/r/[slug]` + `/c/[slug]`. The real new work is the indexing policy and moderation for user-generated packs.

### Cited Findings
- `next.config.ts` transpiles `@singularity/core` and `@singularity/nodes`, so shared schemas and content can be imported, and rewrites `/api/*` to Hono in dev ([apps/landing/next.config.ts:L5-L11](apps/landing/next.config.ts)). The sitemap already imports `COACHES` from `@singularity/nodes/coaches` ([sitemap.ts:L3](apps/landing/app/sitemap.ts)).
- API helpers fetch with `next: { revalidate }`. `APP_URL` and `SITE_URL` are env-driven ([apps/landing/lib/api.ts:L12-L37, L83-L90](apps/landing/lib/api.ts)).
- Ritual pages are indexable (no `robots` override) with canonical and OG ([apps/landing/app/r/[slug]/page.tsx:L8-L20](apps/landing/app/r/[slug]/page.tsx)). Challenge pages are `index: false` ([apps/landing/app/c/[slug]/page.tsx:L18](apps/landing/app/c/[slug]/page.tsx)).
- OG images use `ImageResponse` at 1200×630 with `ogFonts()`, which reads Bricolage `.woff` from `@fontsource/bricolage-grotesque` at request time because `next/og` can't read woff2 ([opengraph-image.tsx:L1-L32](apps/landing/app/c/[slug]/opengraph-image.tsx); [og-fonts.ts:L1-L18](apps/landing/lib/og-fonts.ts); [AGENTS.md, Gotchas](AGENTS.md)).
- The sitemap pulls up to 100 rituals with `lastModified` and priority ([sitemap.ts:L5-L12](apps/landing/app/sitemap.ts)). The layout sets site-wide `openGraph.siteName` ([apps/landing/app/layout.tsx:L11](apps/landing/app/layout.tsx)).

### Inferences
- **Public pack page:** server-render the pack title, topic, card count and a few sample questions as real HTML for SEO, with a "Take the quiz" button into `${APP_URL}/s/<slug>`, an OG image (title plus "N questions" in big type) and possibly quiz structured data.
- **Indexing policy:** only packs the creator marks public (an explicit flag on the new `packs` table) should be indexable. Challenge-style result pages stay `noindex` as today. Seeded built-in packs could be `featured`, as rituals are.
- **Report-abuse path:** user-generated text pages need one. The earlier report flags this for Live Deck, and it applies equally here. It is also a reason not to store source material server-side (the earlier report's privacy note: store only generated questions).

### Gaps
- Whether quiz structured data (schema.org `Quiz`) yields rich results was not researched here; it is outside the codebase scope.
