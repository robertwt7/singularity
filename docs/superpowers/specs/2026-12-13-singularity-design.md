# Singularity: a living graph of AI senses

## Context
`/home/robertwt7/Development/singularity` is empty. You asked for a "crazy", extensible showpiece that pushes the web to its limit: open models for image generation, voice cloning and camera detection, built with React and a Hono + SQLite backend in a monorepo that is simple to run and host, and something you can share.

**Concept (proposed, then built on by your Hybrid answer):** a full-screen WebGL camera playground. Underneath it sits a node graph where every AI power is a plugin node. Wiring nodes together makes a "ritual", and each ritual can be shared as a short link.

Machine: Node 22, pnpm 10, RTX 3080 (10 GB) under WSL. No git repo yet.

## Goals / non-goals / anti-goals
- **Goals:** a jaw-drop first 10 seconds; adding a new model means adding one file; share links that work for anyone (the vision nodes always run); `pnpm dev` runs everything; one container to host.
- **Non-goals (v1):** user accounts and auth, mobile-first layout, training models, a multi-user realtime collaborative editor.
- **Anti-goals:** a public link that can drain your API bill; cloning a voice from an uploaded clip of someone else; a generic "AI dashboard" look; the scene dropping below about 30 fps because inference blocks the render loop.

## Approaches (decided)
- **Hybrid compute (you picked this).** Vision runs in the browser with MediaPipe Tasks Vision on the GPU delegate. Heavy generation goes through a server *provider* layer with three backends: `local` (a Python GPU sidecar on the 3080), `fal`, and `replicate`, chosen through env vars.
- These were rejected: browser-only (image gen and cloning too weak), local-only (links die when your PC is off), cloud-only (cost exposure).

## Architecture (my calls)
```
singularity/
  apps/landing    Next.js (App Router) for SEO: marketing home, /gallery (server-rendered from the API),
                  /r/[slug] ritual pages with generateMetadata + dynamic OG image (next/og) so shared
                  links unfurl nicely in chat apps. The "Open" button deep-links into the app. Shares Tailwind tokens.
  apps/web        Vite + React 19 + TS (the app itself, served under /app), Tailwind v4, React Three Fiber + drei + postprocessing,
                  @xyflow/react (node editor), motion, zustand
  apps/server     Hono on @hono/node-server, better-sqlite3 + drizzle, zod; serves the built web app in prod
  packages/core   graph types, port type system, runtime scheduler, defineNode() SDK (pure TS, vitest)
  packages/nodes  built-in node plugins (browser + server-backed), one file each
  services/gpu    Python FastAPI sidecar (uv): SDXL-Turbo img2img (diffusers, fp16),
                  F5-TTS voice clone, faster-whisper STT; WebSocket for the realtime frame stream
  packages/ui     shared design tokens / Tailwind theme used by landing + web
  Dockerfile(s), docker-compose.yml (landing :3000, server+web :8787, Caddy in front routing
                  /app and /api to the server and everything else to Next; gpu profile optional), README
```

**Node SDK (`packages/core`):**
`defineNode({ type, title, category, runtime: 'browser'|'server', inputs, outputs, params: zodSchema, setup(ctx), tick?(ctx, inputs), onInput?(ctx, port, value), dispose() })`
- Port types: `video`, `landmarks`, `detections`, `image`, `audio`, `text`, `number`, `trigger`.
- Editor wiring is type-checked against these. The param UI is generated automatically from the zod schema.
- Runtime: stream nodes tick on requestAnimationFrame. Async nodes (gen, LLM, TTS) are event-driven and keep only the latest request ("latest wins"), so slow models never stall the frame loop.
- MediaPipe runs in a Web Worker on an OffscreenCanvas wherever possible.

**Built-in nodes (v1):** Camera, Mic, Hands, Pose, Face, Objects (MediaPipe), Speech-to-Text, LLM (the Claude API, model `claude-sonnet-5-5`; load the claude-api skill before writing it), Image Gen (img2img/txt2img), Voice Clone + Speak, Shader FX, Particle Field, Audio-Reactive, Text-in-3D, Stage (final output).

**Server (`apps/server`):**
- `GET/POST /api/rituals`, `GET /api/rituals/:slug`, `POST /api/rituals/:slug/fork`.
- The gallery lists rituals with thumbnails stored in SQLite.
- Provider routes `/api/gen/image`, `/api/voice/clone`, `/api/voice/speak`, `/api/stt`, `/api/llm`, plus `WS /api/gen/stream` for realtime img2img.
- Per-IP rate limit on all generation routes.
- **BYO key:** a visitor can paste their own fal/Anthropic key. It is stored only in their browser and sent per request; the server's own keys can be restricted to the owner with `OWNER_TOKEN`.

**Voice-clone safety (my call):** you clone only from a live mic recording made in the session, after reading a short consent line on screen. There is no file upload in v1.

**Built-in rituals:**
1. **Particle Mirror** (browser-only): your camera as ~200k GPU particles; open hands push them, a pinch makes a vortex.
2. **Dreamwalk:** camera → SDXL-Turbo img2img at about 5–8 fps; you say the style out loud and the world repaints, cross-faded with a shader.
3. **Echo:** you speak → STT → LLM → a reply in your cloned voice; the visuals pulse with the audio.
4. **Oracle Eye:** objects detected → 3D labels anchored in the scene; the LLM narrates what it sees.

**Look:** dark, cinematic and glassy, with bloom and grain. A single keypress (`Tab`) flips between the scene and the graph with an animated transition. Load the frontend-design skill before building the UI.

## Milestones
1. Scaffold: git init, pnpm workspace, tsconfig base, Hono + SQLite + drizzle migrations, Vite web shell. Save this design to `docs/superpowers/specs/2026-12-13-singularity-design.md`.
2. `packages/core`: types, defineNode, graph validation, scheduler, with vitest tests written first.
3. Browser vision nodes + Stage/particles, giving ritual 1 working end to end.
4. Node editor (React Flow), auto param UI, save/share/fork, gallery, `/r/:slug` route.
5. Provider layer + `services/gpu` sidecar (image, STT, clone, speak) + fal fallback; rituals 2 and 3.
6. LLM node + Text-in-3D; ritual 4.
6b. `apps/landing` (Next.js): hero with an animated WebGL teaser, gallery, /r/[slug] SEO + OG images, sitemap.xml, robots.txt.
7. Polish: transitions, loading and permission states, rate limits, BYO key UI, Dockerfile/compose, README with a "how to write a node" guide.

## Left to the builder
Exact shader math, particle counts per GPU tier, the drizzle schema details, the visual tokens (within the look above), and the sidecar model download/caching layout.

## Verification
- `pnpm test`: vitest for core (graph validation, scheduler, latest-wins) and the server routes via `app.request()`.
- `pnpm dev`: open http://localhost:5173 in a Windows browser (camera works on localhost). Check that ritual 1 runs with no server keys at all.
- Playwright (webapp-testing skill) with a fake media stream (`--use-fake-device-for-media-stream`): load each ritual, take screenshots, and check that save → share link → reopen round-trips through SQLite.
- `services/gpu`: a smoke script that times one SDXL-Turbo frame (target under 200 ms at 512px), one clone + speak, and one STT run on the 3080.
- Landing: `next build` passes. `curl` on /r/:slug returns HTML that contains the og:title/og:image meta, and the OG image route returns a PNG.
- `docker compose up`: Caddy on one port serves the landing at /, the app at /app and the API at /api.
