# Hosted proprietary AI APIs for consumer web features (as of 14 Dec 2026)

Scope note: the Claude rows lean on Anthropic's official pricing page, which I fetched, and on Anthropic's bundled `claude-api` reference skill (model and feature tables cached 2026-11-03), which mirrors platform.claude.com. Where a fact comes from the skill and not from a page I fetched, I cite the official docs URL the skill points to and mark it "(skill ref)". OpenAI and Google facts come from their official pages where I could fetch them. Most per-unit prices for third-party vendors (ElevenLabs, avatars, STT, image models) come from aggregator blogs and are marked as such. Treat those as order-of-magnitude figures only.

## 1. Anthropic Claude API: current models and features that enable new consumer features

### Takeaway
Since Singularity already calls `claude-opus-5-5`, most new Claude capability is a request flag away. Web search and fetch, PDF and vision input, structured outputs, code execution with file generation, and the Files API are all GA. Computer use and a new **browser use toolset** let an agent act on a screen or a web page. Managed Agents (beta) hosts a whole agent loop plus a sandbox for $0.08 per session-hour plus tokens. Fast mode (2x price, up to 2.5x output speed) and message threads (beta) cut perceived latency for voice-style turn-taking. Anthropic has no realtime speech-to-speech API (none found), so voice features must pair Claude with a separate STT/TTS service.

### Cited Findings
**Models and prices**
- Claude Opus 5.5: $4 / MTok input, $20 / MTok output. Cache hits cost $0.20 / MTok (0.05x). Sonnet 5.5 is $2 / $10. Haiku 5.5 is $0.10 / $0.50 for prompts up to 100K tokens and $0.50 / $2.50 above that. Fable 5.2, the most capable widely released model, is $8 / $40. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- Claude 4.6 and later models (except Haiku 5.5) get the full 1M-token context at standard pricing. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- The Batch API is 50% off (Opus 5.5 is $2 / $10). Fast mode is not available with Batch. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- The API has no free tier or trial, and the minimum credit purchase is $5. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)

**Opus 5.5 constraints that matter to the existing code (skill ref)**
- Thinking cannot be disabled. `{type:"disabled"}` returns a 400, and depth is set with `output_config.effort`, whose default is `medium`.
- Forced `tool_choice` (`any` or `tool`) returns a 400. Use `auto` with `strict: true` tools, or structured outputs.
- Computer use works only through `computer_toolset_20260801` on the Claude API.
- Refusals come back as `stop_reason: "refusal"`. The server-side `fallbacks: "default"` option is beta (`server-side-fallback-2026-07-01`).
- Source for all four: [Migration guide](https://platform.claude.com/docs/en/about-claude/models/migration-guide.md)

**Perception and input**
- **Vision** accepts base64 or URL images. — [Vision docs](https://platform.claude.com/docs/en/build-with-claude/vision.md) (skill ref)
- **PDF input** is GA with no beta header. Limits are 32 MB per request and 600 pages. — [PDF support](https://platform.claude.com/docs/en/build-with-claude/pdf-support.md) (skill ref)
- **Citations** are GA. They return page-level locations for PDFs but cannot be combined with structured outputs. — [Citations](https://platform.claude.com/docs/en/build-with-claude/citations.md) (skill ref)
- **Files API** is now GA (`client.files.*`, no beta header). You upload a file once and reference it by `file_id`. It is not available on Bedrock or Vertex. — [Files API](https://platform.claude.com/docs/en/build-with-claude/files.md) (skill ref)

**Output control**
- **Structured outputs** (`output_config.format`) and **strict tool use** (`strict: true`) are GA on every platform. The old `output_format` is deprecated. — [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs.md) (skill ref)

**Server tools**
- **Web search** (`web_search_20260318`, which has dynamic filtering) is GA and costs $10 per 1,000 searches plus tokens. A failed search is not billed. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- **Web fetch** has no extra charge beyond tokens. A 10 kB page is about 2,500 tokens. It can only fetch URLs already present in the conversation. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing); the URL rule is from the skill ref
- **Code execution** is free when used alongside web search or fetch. Otherwise each org gets 1,550 free hours a month, then $0.05 per container-hour, with a 5-minute minimum. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- The sandbox has python-docx, python-pptx, matplotlib, pillow and pypdf, and generated files come back through the Files API. — [Code execution](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool.md) (skill ref)

**Agentic tools**
- **Computer use** (`computer_toolset_20260801`) adds about 4,500 input tokens per request, and screenshots are billed as image input. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- **Browser use toolset** (`browser_toolset_20260801`) adds about 6,600 input tokens. Its tool results include screenshots, accessibility trees, page text, and console and network entries. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- On status: the skill's availability table lists computer use as beta for older versions and GA (no beta header) for the toolset on Opus 5.5. It does not list a status for the browser toolset. — [Computer use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool.md) (skill ref)
- **Agent Skills** run on the Messages API through `container.skills` plus code execution. They are GA on the first-party API and not on Bedrock or Vertex. — [Skills overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview.md) (skill ref)
- The **MCP connector** (beta `mcp-client-2025-11-20`) lets Claude call remote MCP servers from a Messages request. — [Features overview](https://platform.claude.com/docs/en/build-with-claude/overview.md) (skill ref)
- **Memory tool** (`memory_20250818`) is GA. The client implements the storage behind it. (skill ref)

**Managed Agents (beta)**
- Agents are persisted and versioned, and each session gets its own container (bash, files, code). Sessions offer an SSE event stream, Skills and MCP, vault credentials, scheduled deployments, "outcomes" (rubric-graded iteration) and multi-agent workflows. They are not ZDR or HIPAA-eligible, and they are not on Bedrock, Vertex or Foundry. — [Managed Agents overview](https://platform.claude.com/docs/en/managed-agents/overview.md) (skill ref)
- Pricing is tokens plus **$0.08 per session-hour**, counted only while the session status is `running`; idle time is free. Anthropic's worked example puts a 1-hour Opus 5.5 session at about $0.43–0.58. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)

**Latency and cost levers**
- **Prompt caching**: a 5-minute cache write costs 1.25x, a 1-hour write 2x, and a read 0.05x on Opus 5.5. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- **Fast mode**: up to 2.5x the output tokens per second. On Opus 5.5 it is GA at $8 / $40 (2x the standard price) with no beta flag (`speed: "fast"`), and on Fable 5.2 it is $16 / $80. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- **Message threads** (beta `message-threads-2026-08-12`): the API keeps the conversation server-side for a short time, so each turn sends only the new messages, giving smaller requests and lower time to first token at the same price. Threads are best-effort, can't be combined with compaction, and are not ZDR-eligible. — [Message threads](https://platform.claude.com/docs/en/build-with-claude/message-threads.md) (skill ref)
- **Compaction** (beta) summarizes the conversation server-side once it reaches about 150K tokens. — [Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching.md) (skill ref)
- **User profiles** (`client.userProfiles.*`) tag each request with its end customer. — [User profiles](https://platform.claude.com/docs/en/manage-claude/user-profiles.md) (skill ref)

### Inferences
**Consumer features these unlock for Singularity**
- **"Read my document" coach.** Upload a PDF (for example a speech, lease or recipe) and get cited, page-anchored answers or a rehearsal script. This fits Speaking Coach's existing pdf.js path. PDF input, citations and the Files API are all GA, so it is low-risk.
- **"Ask about what the camera sees, with the web".** Send a camera frame as vision input and turn on web search, for example to identify a product and check reviews or prices. Each search costs about $0.01.
- **Agent that books things.** Managed Agents with the browser toolset could drive a booking site. It is beta, and on screen-heavy tasks the tokens cost far more than the $0.08/h runtime. Show approvals in the UI; Managed Agents has permission policies (`always_ask`).
- **"Watch my screen" helper.** Capture frames with getDisplayMedia and send them to Claude vision on a `latestWins()` cadence. Computer use is only needed when Claude must act, not just watch.
- **Haiku 5.5** at $0.10 / $0.50 makes high-frequency frame or caption commentary cheap. Fast mode and threads help spoken back-and-forth in Hands-free and Live Translator.
- **Generated artifacts.** Code execution can return real `.pptx`, `.docx` or chart files, for example a "workout report" or a "speech feedback PDF".

**Changes the current code may need**
- `apps/server/src/routes/llm.ts` uses `claude-opus-5-5` with `fallbacks: "default"`. Thinking can't be disabled on that model, so the low-effort setting is the right latency control. Any forced `tool_choice` would 400.

### Gaps
- I did not find a native Anthropic realtime voice or speech-to-speech API.
- I did not open the browser-toolset docs page, so its GA or beta status and which models support it are unverified.
- I found no measured latency figures (TTFT) for Opus 5.5 or Haiku 5.5. The pricing page says only "up to 2.5x" for fast mode.
- The MCP connector's current beta header and status come from the skill (cached 2026-11-03), not a fetched page.

## 2. Realtime voice and multimodal APIs (OpenAI Realtime, Gemini Live, Anthropic)

### Takeaway
OpenAI's Realtime API is GA. Its current model is `gpt-realtime-2.1` (plus a mini), and the browser connects over WebRTC with an ephemeral client secret that the server mints. Audio costs roughly $32 in and $64 out per MTok, which works out to a few cents to about $0.25 per minute. Gemini Live is markedly cheaper: about $0.005 per minute of audio in, $0.018 out, and $0.002 per minute of video in. It streams audio and video over WebSocket with ephemeral tokens. Both providers now sell dedicated live-translation models, which compete directly with Singularity's Chrome-Translator-based Live Translator. Anthropic has no equivalent.

### Cited Findings
**OpenAI**
- In the browser, the app server creates an ephemeral client secret with `POST /v1/realtime/client_secrets`. The frontend uses it to open a session, and WebRTC calls go through `/v1/realtime/calls`. Servers use WebSocket. — [OpenAI Realtime guide](https://developers.openai.com/api/docs/guides/realtime)
- Realtime agents support functions, MCP servers and connectors. Dedicated modes exist for live translation, live transcription (captions) and file transcription. The guide claims "low first-audio latency" but gives no figure. — [OpenAI Realtime guide](https://developers.openai.com/api/docs/guides/realtime)
- The GA interface is current. The `OpenAI-Beta: realtime=v1` header was shut down on May 12, 2026. — [OpenAI deprecations](https://developers.openai.com/api/docs/deprecations)
- Deprecations: `gpt-realtime`, `gpt-realtime-2025-08-28` and `gpt-realtime-mini` shut down Jan 20, 2027 (replacement `gpt-realtime-2.1` / `-2.1-mini`). `gpt-realtime-2` shuts down Jun 1, 2027. `tts-1`, `tts-1-hd` and `gpt-4o-mini-tts` shut down Jan 6, 2027 (replacement `gpt-realtime-2.1-mini`). — [OpenAI deprecations](https://developers.openai.com/api/docs/deprecations)
- Pricing for `gpt-realtime-2.1` is about $32 / MTok audio in, $0.40 cached and $64 out; text is $4 / $24. The mini is $10 / $0.30 / $20. These are third-party figures; I could not fetch OpenAI's pricing page. — [Forasoft pricing](https://www.forasoft.com/blog/article/openai-realtime-api-pricing); [Cekura](https://www.cekura.ai/blogs/openai-realtime-api-pricing)
- Per-minute estimates are about $0.06–0.24 on the flagship model, depending on caching, and $0.02–0.05 on the mini. A `gpt-realtime-translate` model is reported at $0.034 per minute (third-party). — [Forasoft](https://www.forasoft.com/blog/article/openai-realtime-api-pricing); [Dograh](https://www.dograh.com/hub/blogs/openai-realtime-api-pricing)

**Google**
- Live model IDs: `gemini-3.8-live`, `gemini-3.8-live-extended-thinking`, `gemini-4-live` and `gemini-3.1-flash-live-preview`.
  - Pricing: text $0.75 in / $4.50 out per MTok, audio $3.00 in (about $0.005 per minute) and $12.00 out (about $0.018 per minute), image or video input $1.00 (about $0.002 per minute).
  - Source: [Google AI Studio pricing](https://aistudio.google.com/docs/pricing)
- Live translate models (`gemini-4-live-translate`, `gemini-3.5-live-translate-preview`): $0.0053 per minute of audio in and $0.0315 per minute of audio out. — [Google AI Studio pricing](https://aistudio.google.com/docs/pricing)
- Live transcription with `gemini-transcribe-live-1`: about $0.0038 per minute in plus $0.0026 per minute out. Batch `gemini-transcribe-1` is about $0.0019 per minute in. — [Google AI Studio pricing](https://aistudio.google.com/docs/pricing)
- Google's examples show browser clients connecting to Live over WebSocket with ephemeral tokens, so the long-lived key stays on the server. Ephemeral tokens work only with the Live API. — [google-gemini/gemini-live-api-examples](https://github.com/google-gemini/gemini-live-api-examples/blob/main/gemini-live-ephemeral-tokens-websocket/README.md)
- **Security note (July 2026):** reports describe ephemeral tokens minted without locked session config, which lets a client inject tools. The fix is to set `live_connect_constraints` when minting the token. — [GBHackers](https://gbhackers.com/google-gemini-live-api-flaw/); [CyberPress](https://cyberpress.org/gemini-live-api-inject-code-execution/)
- Google also offers a Live translate guide. — [Live translation with Gemini Live API](https://aistudio.google.com/docs/live-api/live-translate)

**Anthropic**
- The `claude-api` reference skill and the pricing page list no audio input or output modality and no realtime endpoint. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)

### Inferences
- **Gemini Live is the standout for camera features.** Streaming the camera and mic to Gemini Live for about $0.025 per minute in total makes a "talk to what you see" coach affordable; for example, a form coach that comments on a squat in real time, or a cooking helper.
- **Gemini Live fits the existing architecture.** Ephemeral tokens let the browser connect directly while the Hono server only mints tokens, which also fits the `OWNER_TOKEN` and BYO-key model. Visitors' own Google keys could mint tokens server-side per request.
- **OpenAI Realtime over WebRTC** gives the most mature browser story (native echo cancellation, plus MCP tools). It costs roughly 5–10x Gemini Live per minute.
- **Translator upgrade.** Live translate models from either vendor could give the Live Translator a speech-to-speech mode in the visitor's own voice timbre, beyond Chrome's text-only Translator. The project's voice-consent rules would need to extend to it.
- **Security:** any token-minting endpoint must lock the model, tools and config, per the Gemini ephemeral-token flaw.

### Gaps
- I could not confirm from an official page whether `gpt-realtime-2.1` accepts image or video input; the guide page mentions only audio.
- OpenAI's official realtime per-token prices were not fetched; the figures above are third-party.
- I found no independently measured end-to-end voice latency (ms) for either API.
- I didn't confirm whether Gemini ephemeral tokens are v1alpha or v1beta today; sources conflict.

## 3. Video and image generation APIs

### Takeaway
**Sora's API is gone.** OpenAI shut down the Videos API and `sora-2` / `sora-2-pro` on Sep 24, 2026, with no replacement.

**Video.** Google's Veo 3.1 is the main hosted option, per third-party sources:
- Lite: about $0.05/s
- Fast: about $0.10–0.12/s
- Standard: about $0.40/s, audio included

Google's own pricing page also lists `gemini-omni-1.2-flash` for video generation and editing at about $0.07/s at 720p.

**Images.** Prices run from cents to dimes:
- Google's Nano Banana family: $0.034 at 1K up to $0.34 at 8K
- OpenAI `gpt-image-2.6-*`
- Ideogram: about $0.03–0.10
- FLUX Kontext: about $0.04–0.08 via fal

**Latency.** For video, assume tens of seconds to minutes and design async UX. I found no official latency figures.

### Cited Findings
**Video**
- OpenAI: the Videos API, `sora-2` and `sora-2-pro` were shut down on Sep 24, 2026, with "no one-to-one replacement". — [OpenAI deprecations](https://developers.openai.com/api/docs/deprecations)
- Third-party rates for Veo 3.1:
  - Lite: about $0.05/s at 720p, $0.08/s at 1080p
  - Fast: about $0.10/s at 720p, $0.12/s at 1080p
  - Standard: about $0.40/s at 720p and 1080p, $0.60/s at 4K, with synced audio included
  - I couldn't verify these on Google's page because the fetch was truncated. — [CloudZero](https://www.cloudzero.com/blog/veo-3-pricing/); [Invideo pricing index](https://invideo.io/blog/ai-video-model-pricing/)
- `gemini-omni-1.2-flash` (video generation and editing, paid only): $1.50 input and $12.00 per MTok video output, which Google puts at about $0.07/s at 720p. — [Google AI Studio pricing](https://aistudio.google.com/docs/pricing)

**Images**
- Google image models on the official page:
  - `gemini-nano-banana-3`: $0.0336 (1K), $0.0504 (2K), $0.113 (4K), $0.3402 (8K), half price in batch
  - `gemini-nano-banana-2.1`: same prices up to 4K
  - `gemini-3.1-flash-image`: $0.067 at 1K
  - `gemini-3.1-flash-lite-image`: $0.0336
  - `gemini-3-pro-image`: about $0.134 at 1K/2K
  - `gemini-2.5-flash-image` is deprecated and shuts down Mar 15, 2027.
  - Source: [Google AI Studio pricing](https://aistudio.google.com/docs/pricing)
- OpenAI image models: `gpt-image-1` shut down on Oct 23, 2026. `gpt-image-1-mini`, `gpt-image-1.5` and `chatgpt-image-latest` shut down on Dec 1, 2026. `gpt-image-2` shuts down Feb 10, 2027. The current replacements are `gpt-image-2.6-sunburst` and `gpt-image-2.6-flare`. DALL-E 2 and 3 shut down May 12, 2026. — [OpenAI deprecations](https://developers.openai.com/api/docs/deprecations)
- Third-party per-image prices:
  - GPT Image 2: about $0.006 at low quality and $0.053 at medium, 1024²
  - Ideogram: about $0.03 / $0.06 / $0.10 by quality, $0.22 with reference images
  - FLUX: Klein about $0.009; FLUX.1 Kontext Pro about $0.04 via fal; Kontext Max about $0.08, which one source labels "legacy"
  - Sources: [eesel.ai](https://www.eesel.ai/blog/nano-banana-3-alternatives); [Wireflow Ideogram pricing](https://www.wireflow.ai/blog/ideogram-api-pricing)

### Inferences
**Feature ideas**
- **"Restyle my photo" or "put me in a scene"** edits with Nano Banana 3 or 2.1 cost about $0.03 each, cheap enough for share-link rituals if the visitor brings a Google key.
- **Short "trailer" clips** from a ritual or workout recap cost about $0.40–$3.20 for 8 s with Veo 3.1 (Lite to Standard). They need async job UX: queue, notify, poll. The frame loop must never wait, which `latestWins` already enforces.

**Implications for the build**
- Any plan that depends on Sora should be dropped.
- Image-edit providers could slot into the existing `Provider` interface (`local` / `fal`) as `google` or `openai` methods. fal already proxies many of these models.

### Gaps
- Official per-second Veo pricing and its model IDs: the Google pricing page fetch was truncated before the Veo and Imagen sections.
- Runway (Gen-4.5 and later), Kling and Luma (Ray) API pricing and latency: not researched because of the tool-call budget.
- Official prices for `gpt-image-2.6-sunburst` and `-flare`: not found.
- Generation latency (seconds per image, minutes per video): no official figures found.
- Whether FLUX Kontext is still current at BFL or superseded by "FLUX 3": unresolved.

## 4. Voice and audio APIs (TTS, cloning, agents, STT, music)

### Takeaway
Hosted TTS and STT are now cheap.
- **TTS:** ElevenLabs costs about $0.04–0.08 per 1,000 characters (third-party). Gemini 3.8 Flash TTS is about $9 per MTok of audio output through 2026, doubling on Jan 1, 2027.
- **Streaming STT** costs under a cent per minute: Deepgram Flux about $0.0065, AssemblyAI Universal-Streaming about $0.0025, Gemini transcribe-live about $0.006.
- **Music:** Lyria 3.5 makes a full song for $0.08. ElevenLabs Music is reportedly about $0.15 per minute.
- **Voice cloning:** hosted providers require consent and block celebrity voices, which matches Singularity's own guardrail.

### Cited Findings
**Google**
- `gemini-3.8-flash-tts`: $0.50 / MTok text in and $9.00 / MTok audio out (about $0.00225 per 10 s) through 2026, rising to $1.00 / $18.00 from Jan 1, 2027. `gemini-3.8-flash-lite-tts`: $6.00 audio out through 2026. — [Google AI Studio pricing](https://aistudio.google.com/docs/pricing)
- Lyria: `lyria-3.5` is $0.08 per full song, paid tier only. `lyria-3-clip-preview` is $0.04 per 30-second clip and `lyria-3-pro-preview` $0.08 per song; the Lyria 3 family is marked legacy. — [Google AI Studio pricing](https://aistudio.google.com/docs/pricing)

**ElevenLabs (third-party figures)**
- TTS: about $0.08 per 1K characters for the expressive models (v4, v3, Multilingual v2) and $0.04 for the fast ones (v4 Turbo, v3 Conversational, Flash). Scribe STT is about $0.20–0.22 per hour. Sound effects are about $0.12 per minute. — [Wireflow ElevenLabs pricing](https://www.wireflow.ai/blog/elevenlabs-api-pricing)
- Eleven Music is about $0.15 per minute plus $1.50 per finetune. — [FelloAI](https://felloai.com/elevenlabs-pricing/)
- Agents cost about $0.08 per call-minute plus the LLM. Vendor-reported latency is about 75 ms for Flash, 100 ms for v4 Turbo and 280 ms for v3 Conversational. This comes from a competitor's page (Cartesia), so weigh it accordingly. — [Cartesia: ElevenLabs pricing](https://www.cartesia.ai/learn/elevenlabs-pricing)
- ElevenLabs' official safety page says it blocks cloning of celebrity and other high-risk voices and requires technological verification for Professional Voice Cloning. — [ElevenLabs safety](https://elevenlabs.io/safety)

**Streaming STT**
- Deepgram Flux (English): about $0.0065 per minute pay-as-you-go, or $0.0077 in another table. Deepgram labels its streaming rates as promotional. — [DIYAI Deepgram pricing](https://diyai.io/ai-tools/speech-to-text/deepgram-pricing-2026/); [Dasha](https://dasha.ai/blog/speech-to-text-pricing)
- AssemblyAI: Universal-Streaming is about $0.15 per hour (about $0.0025 per minute). Universal-3.5/3.6 Pro Realtime is about $0.45 per hour. Streaming diarization adds $0.12 per hour. — [AssemblyAI pricing](https://www.assemblyai.com/pricing.md); [Dasha](https://dasha.ai/blog/speech-to-text-pricing)

### Inferences
- **Replacing Chrome's Google speech path.** Deepgram, AssemblyAI or Gemini transcribe-live could give speaker-labelled, cross-browser streaming STT for Speaking Coach and Hands-free. The screens currently note that speech goes through Google in Chrome. A hosted STT would make it work on Firefox and Safari too, at under a cent per minute.
- **Emotion- and prosody-aware delivery feedback** for Speaking Coach is the natural fit for Hume. I could not source Hume's pricing or current status (see Gaps).
- **"Score my workout" soundtrack.** Lyria 3.5 at $0.08 per song is cheap enough to generate a track for each challenge link or ritual.
- **Voice cloning on hosted providers.** Using ElevenLabs instead of the local F5-TTS would mean passing the consent recording through. ElevenLabs requires consent, but its verification mechanism for Instant Voice Clone is not documented in the sources I found. Singularity's own live `CONSENT_LINE` check would stay the gate.

### Gaps
- **Cartesia Sonic** and **Hume EVI / Octave**: no pricing or latency found in two searches.
- **Suno API**: not researched. I found no evidence of an official public API.
- ElevenLabs official API prices: all figures above are third-party, and I didn't fetch the official pricing page.
- No independent TTS latency benchmarks.

## 5. 3D and world models

### Takeaway
Two hosted world-model APIs exist. World Labs' **Marble** World API makes a navigable 3D world (Gaussian splats) for about $1.20–2.50 each. Google lists **`genie-4`** on its Interactions API at about $0.10 per second of video output, a real-time interactive world model. Both make "turn this photo into a world you can walk through" a plausible WebGL feature, since three.js can render splats. I did not research Meshy or Tripo pricing.

### Cited Findings
- World Labs Marble API:
  - Credits are $1 per 1,250 ($5 minimum).
  - A standard world (Marble 1.0 and 1.1) costs 1,500 credits, about $1.20; a draft costs 150 credits. Marble 1.1 Plus has a median cost of about $1.28 and a maximum of about $2.48.
  - Splat conversion costs $5 refined or $0.50 draft. It is in beta.
  - App credits can't be used for the API.
  - Source: [World Labs API pricing](https://docs.worldlabs.ai/api/pricing)
- One unconfirmed blog reports that AMD agreed to acquire World Labs for about $8.2B, with no statement on API continuity. — [Beri.net](https://www.beri.net/article/amd-world-labs-acquisition-marble-world-api-continuity-world-model-hardware-lock-in) (single source, unverified)
- Google `genie-4` (Interactions API, paid only): $1.50 / MTok input, $9.00 text output, $17.50 video output (about $0.10/s). — [Google AI Studio pricing](https://aistudio.google.com/docs/pricing)

### Inferences
- **"Step into your photo".** Capture a camera frame, generate a Marble world for about $1.20, and render the splat in the existing three.js scene. This is a strong "jaw-drop" candidate, but it is slow and async, and each run costs real money, so it should be BYO-key or owner-gated.
- **Genie 4** returns video frames of an interactive world, not 3D geometry. It suits a streamed "dream world" view more than a scene you can remix. The price, about $6 per minute, makes it a demo feature rather than an everyday one.

### Gaps
- Meshy, Tripo and Luma 3D (Genie) API pricing, latency and output formats: not researched.
- Genie 4: no interface details, latency, or GA/preview status found. The pricing page lists it as paid-only.
- Marble generation latency: not found.

## 6. Other useful hosted APIs (grounding, maps, avatars, health/nutrition)

### Takeaway
- **Grounding:** Google charges $14 per 1,000 requests for Search grounding and the same for Maps grounding after 5,000 free a month. Claude web search costs $10 per 1,000.
- **Realtime talking avatars** are a mature category at about $0.08–0.37 per minute: HeyGen LiveAvatar is cheapest, Tavus CVI more managed. All avatar figures are third-party.
- **Health and nutrition vision:** I found no dedicated hosted API in this pass.

### Cited Findings
- Google Search and Maps grounding: 5,000 free requests a month shared across Gemini 3+ models, then $14 per 1,000. The Search tier also has a daily cap of 1,500. — [Google AI Studio pricing](https://aistudio.google.com/docs/pricing)
- Claude web search: $10 per 1,000 searches. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- HeyGen LiveAvatar:
  - LITE (you supply the voice stack): about $0.079–0.095 per minute
  - FULL (HeyGen supplies the LLM and voice): about $0.158–0.19 per minute
  - Claimed median time to first frame is under 300 ms; one evaluation measured about 471 ms.
  - Source: [Forasoft avatar guide](https://www.forasoft.com/blog/article/interactive-ai-avatar-development); [talking-avatar.dev](https://talking-avatar.dev/compare/avatar-api-pricing)
- Tavus CVI: about $0.24–0.37 per minute with a 30-second minimum per conversation. It claims sub-600 ms end to end. — [talking-avatar.dev](https://talking-avatar.dev/blog/cheapest-ai-avatar-api-pricing-2026); [Akapulu pricing index](https://blog.akapulu.com/p/real-time-avatar-api-pricing-index/)

### Inferences
- **Maps grounding** enables "find me a gym or park nearby for this workout" and "where can I practise speaking (meetups)" without a separate Places integration.
- **Interview practice with a realtime avatar.** An avatar interviewer for Speaking Coach costs about $5–20 per hour. Likeness rules apply if users upload their own face (see section 7).
- **Food photo nutrition estimates** could be done with Claude or Gemini vision plus structured outputs, without a dedicated nutrition API. Pulse's "no medical claims" rule should extend to this.

### Gaps
- D-ID realtime: not researched.
- Dedicated nutrition or health vision APIs (for example Passio or LogMeal): not researched.
- OpenAI web search tool pricing: not researched.
- Avatar figures are all from comparison blogs; I didn't fetch official vendor pricing pages.

## 7. Consent, safety and policy constraints for consumer apps

### Takeaway
The few points I could source:
- ElevenLabs blocks celebrity and high-risk voice clones and verifies Professional clones.
- Gemini Live ephemeral tokens must be locked down to prevent tool injection.
- Claude has safety classifiers that return `refusal`, and Opus 5.5 adds `bio` to the refusal categories.

I found no sourced, provider-specific rules on minors, likeness or health claims in this pass. That is a significant gap for the report.

### Cited Findings
- ElevenLabs blocks cloning of celebrity and other high-risk voices and requires technological verification for Professional Voice Cloning. — [ElevenLabs safety](https://elevenlabs.io/safety)
- A third-party policy tracker summarizes ElevenLabs' policy as requiring explicit consent before cloning a voice, with suspension for violations. It notes that the verification mechanism is unspecified and that API integrators must make sure their own consent collection satisfies the policy and the law. — [ConductAtlas](https://conductatlas.com/platform/elevenlabs/elevenlabs-safety-policy/voice-cloning-consent-requirement/)
- Gemini Live ephemeral-token misconfiguration allowed tool injection; the mitigation is `live_connect_constraints`. — [GBHackers](https://gbhackers.com/google-gemini-live-api-flaw/)
- On Opus 5.5, Claude safety classifiers decline with `stop_reason: "refusal"` and a category in `stop_details`, with categories including `cyber`, `bio` and `reasoning_extraction`. The app should check `stop_reason` before reading content. — [Migration guide](https://platform.claude.com/docs/en/about-claude/models/migration-guide.md) (skill ref)
- Managed Agents and message threads are not eligible for ZDR, which matters if users upload personal documents. — [Message threads](https://platform.claude.com/docs/en/build-with-claude/message-threads.md); [Managed Agents overview](https://platform.claude.com/docs/en/managed-agents/overview.md) (skill ref)

### Inferences
- Singularity's live-recorded `CONSENT_LINE`, which binds a voice to the browser that recorded it, is stricter than ElevenLabs' stated gate. It should be kept as the gate for any hosted cloning provider, and for any avatar or face-likeness feature, by analogy.
- Any feature that sends camera frames to a hosted API breaks the current "coaches never upload video" promise. New features should be opt-in, labelled per screen, and kept out of the existing coaches unless the owner agrees.
- Server-minted ephemeral tokens (OpenAI client secrets, Gemini tokens) must pin model, tools and instructions server-side, so a visitor can't repurpose the owner's quota.

### Gaps
- OpenAI and Google usage policies on minors, likeness, deepfakes of real people, and voice cloning: not researched.
- Whether generated media carries SynthID or C2PA watermarking (Veo, Nano Banana, gpt-image): not researched.
- FTC, EU AI Act or state law on health claims and AI-generated likeness for consumer apps: not researched.
- Hume, Tavus and HeyGen consent requirements for custom replicas or avatars: not researched.
