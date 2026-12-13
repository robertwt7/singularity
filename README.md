# Singularity

A playground where your **camera**, your **voice** and **open AI models** wire together into live, shareable *rituals*.

Open it and your webcam dissolves into 262,144 GPU particles that you push around with your bare hands. Press **Tab** and the scene lifts to reveal the node graph behind it. Rewire it: hands → particles, voice → image model, objects → Claude. Then press **Share** to get a link that unfurls with a preview image and runs on anyone's camera.

| Ritual | What happens | Needs |
|---|---|---|
| **Particle Mirror** | You as a quarter-million particles. Open palm repels, fist attracts, pinch makes a vortex, open mouth detonates. | Nothing: it runs in the browser |
| **Dreamwalk** | Your camera repainted live by SDXL-Turbo. Say a style out loud and the world re-renders. | Image model (local GPU or fal) |
| **Echo** | Talk, and a reply comes back in a clone of *your own* voice; the particles breathe with it. | Claude; voice clone optional (falls back to the browser voice) |
| **Oracle Eye** | Thermal vision with AR object tags, plus an oracle that looks through your camera and narrates. | Claude |

## Coaches: the everyday part

Six full-screen tools built from the same nodes. They need no keys, and no video leaves the browser.

| Coach | What it does | Link |
|---|---|---|
| **Rep Coach** | Counts push-ups, squats and jumping jacks, and times planks. It checks your form ("Go lower", "Hips sagging") and calls your count out loud. Half reps don't count. **Challenge a friend** makes a link with a leaderboard. | `/app/coach/reps` |
| **Speaking Coach** | A teleprompter that follows your voice, with live pace, filler words, long pauses and eye contact. Comes with 28 scripts (warm-ups, everyday, work, big moments, public-domain famous speeches), a script of the day and 40 practice questions. With Claude it drafts your script and suggests a tighter version, which it can read back in your own cloned voice. | `/app/coach/speak` |
| **Pulse** | Reads your heart rate from tiny colour changes in your face (remote PPG), lets the particles beat with it, and walks you through box or 4-7-8 breathing, then measures again. Not a medical device. | `/app/coach/pulse` |
| **Desk Guardian** | Calibrates to how you sit, then nudges you when you lean in, slouch or tilt your head and when you stop blinking. Runs a focus timer that pauses when you leave, and 20-20-20 eye breaks that only count down while you actually look away. Pops out into an always-on-top window (Chrome, Edge). | `/app/coach/desk` |
| **Live Translator** | Subtitles in another language floating beside your face as you talk, or a face-to-face conversation mode for a phone on the table. Uses Chrome's built-in on-device translator (19 languages); without it, Claude translates finished sentences if a key is set. | `/app/coach/translate` |
| **Hands-free** | Gesture control: swipe the air to turn recipe steps or PDF slides, pinch to start a kitchen timer, hold up a palm to hear a step again, point for a laser pointer. Six built-in recipes or paste your own; PDFs never leave the browser. | `/app/coach/hands` |

History, personal bests and day streaks are kept per browser. On a phone the camera needs HTTPS, so use a deploy or a tunnel; plain `localhost` only works on the same machine.

## Quick start

```bash
make dev                  # installs deps, creates .env, starts everything
make                      # lists every command (prod, gpu, check, docker…)
```

Add `FAL_KEY` / `ANTHROPIC_API_KEY` to `.env` if you have them.

- App: http://localhost:5173/app
- Landing (SEO, gallery, share pages): http://localhost:3000
- API: http://localhost:8787

Visitors can also paste their own fal.ai or Anthropic keys under **Keys** in the app. Keys stay in their browser and are forwarded per request; the server never stores them.

### Local models on your GPU (optional)

```bash
make gpu-setup     # ~12 GB of torch + weights
make gpu           # sidecar on :8188
make bench         # timings
```

It runs SDXL-Turbo with the TAESD-XL decoder (img2img, the target is under 200 ms per 512px frame on an RTX 3080), F5-TTS for zero-shot voice cloning, and faster-whisper for speech. Models load lazily, so VRAM is only used for what your rituals touch. The server detects the sidecar through `GPU_URL` and prefers it over fal.

## Architecture

```
apps/
  web/        Vite + React 19 + React Three Fiber + postprocessing + React Flow. The playground, served at /app
  server/     Hono on Node + SQLite (better-sqlite3/drizzle). Rituals, voices, provider routing, rate limits, WS stream
  landing/    Next.js App Router. Home, /gallery, /r/[slug] with generateMetadata + dynamic OG images, sitemap
packages/
  core/       Graph types, port type system, validation, diffing runtime, latestWins scheduler (pure TS, tested)
  nodes/      Built-in node plugins (one file per family) and the built-in rituals (pure data)
  ui/         Shared Tailwind v4 theme tokens
services/
  gpu/        FastAPI sidecar: /image, /stt, /speak
```

**Where things run.** Vision (MediaPipe hands/gestures, face mesh + blendshapes, pose, objects) and all rendering run in the visitor's browser, so a shared link always works. Generation goes through the server's provider layer: `local` (the GPU sidecar) or `fal` (cloud), chosen per request from server config and the visitor's own keys. Claude goes through the Anthropic SDK (`claude-opus-5-5` by default, `LLM_MODEL` to change; the server-side refusal fallback is enabled).

**The runtime.** A graph is JSON (`{ nodes, edges }`). `Runtime.apply(graph)` diffs against the running graph, so editing a slider never reopens your camera or reloads a model. Stream values (video, landmarks, numbers) are read each frame by `tick()`; events (text, triggers) arrive through `onInput()`. Slow models are wrapped in `latestWins()`, which allows one request in flight and keeps only the newest pending one, so a 60 fps loop never queues stale frames.

## Write a node

Each node is a single `defineNode()` call. Its params are a zod schema, and the inspector UI is generated from it.

```ts
// packages/nodes/src/nodes/my-node.ts
import { z } from 'zod'
import { defineNode } from '@singularity/core'
import type { AppServices } from '../services'

export const Wobble = defineNode<{ speed: number }, AppServices>({
  type: 'transform.wobble',
  title: 'Wobble',
  category: 'transform',
  description: 'Turns a number into a wobbly number.',
  inputs: { value: { type: 'number' } },
  outputs: { value: { type: 'number' } },
  params: z.object({ speed: z.number().min(0).max(10).default(2).describe('Speed') }),
  tick(ctx, inputs, time) {
    const v = typeof inputs.value === 'number' ? inputs.value : 0
    ctx.emit('value', v * (0.5 + 0.5 * Math.sin((time / 1000) * ctx.params.speed)))
  },
})
```

Then add it to `BUILTIN_NODES` in `packages/nodes/src/index.ts`. Port types are `video, image, landmarks, detections, audio, text, number, trigger, layer`; the editor only lets compatible ports connect (`canConnect` in core). Nodes get `ctx.services`:

- `stage`: mount three.js objects and read the viewport
- `api`: authenticated fetch and WebSocket access to the server
- `media`: shared camera, mic and AudioContext
- `ui`: toasts and the consent recorder

For a new *model*, add a method to the server `Provider` interface (`apps/server/src/providers`), implement it for `local` and/or `fal`, and expose a route.

## Sharing and SEO

Rituals are immutable: **Share** saves a new row with a canvas thumbnail and copies `/r/<slug>`. That page is rendered by Next.js with Open Graph and Twitter tags and a generated 1200×630 preview image, so links unfurl properly in chat apps. Remixing a ritual records its parent.

## Database and migrations

SQLite via better-sqlite3 and drizzle. The schema lives in `apps/server/src/schema.ts`, and the SQL migrations in `apps/server/drizzle/`. The server applies any pending migrations every time it starts, so `make dev`, `make prod` and Docker all migrate on their own.

```bash
# edit apps/server/src/schema.ts, then:
make db-migration   # writes the next SQL file in apps/server/drizzle/; review it and commit it
make db-studio      # browse the database
make db-backup      # consistent snapshot into data/backup-<timestamp>.db
```

The database is one file on the server's disk: `DATABASE_PATH`, which in dev resolves to `apps/server/data/singularity.db`. In Docker it is `/data/singularity.db` on the `data` volume, so it survives rebuilds. Back it up before deploying a new migration.

## Hosting

```bash
make prod          # one port (8787): /api and /app from Hono, everything else proxied to Next
make docker        # same, in a container, with SQLite on a volume
make docker-gpu    # plus the GPU sidecar (needs the NVIDIA Container Toolkit)
```

Set `OWNER_TOKEN` before exposing it publicly. Your server's own GPU and keys then only serve requests that carry the token (paste it under **Keys**). Everyone else can still run the browser-only rituals or bring their own keys. All generation routes are rate-limited per IP.

## Consent and privacy

- Voice cloning only uses a clip recorded **live in the app**, of the person reading a consent line. The server rejects any other reference text, there is no file upload, and a cloned voice is tied to the browser that recorded it, so people who open your shared rituals can't use it.
- Camera frames never leave the device unless a node marked **model** is in the graph (Image Gen, Claude with vision). The coaches never upload video. They save only numbers (count, form score, bpm, pace) to the history.
- The Speaking Coach uses the browser's own speech recognition, which in Chrome is processed by Google.

## Tests

```bash
make check       # core runtime + graph validation, server routes, built-in rituals against the registry, typecheck
```
