# Teach Singularity's camera to understand and answer

As of December 2026, the biggest new possibility for Singularity is that a camera frame can reach a multimodal model without leaving the visitor's machine. **Chrome 148 made the Prompt API stable on the web, with image and audio input and JSON-schema output.** **Transformers.js v4 now runs vision, speech, segmentation and OCR models on WebGPU in Chrome, Edge, Firefox (Windows and Mac) and Safari 26.** Together these let Singularity move from tracking landmarks to answering questions about what the camera sees, for free and with nothing uploaded. That matches how people actually use AI: practical guidance, information seeking and writing make up about **75–80% of ChatGPT conversations**. It also answers the most common complaints about paid single-purpose apps: subscription traps, inaccuracy and server-side retention.

The catch is reach. Chrome's built-in model needs a desktop with **more than 4 GB of VRAM or 16 GB of RAM, plus 22 GB of free disk**. So every built-in AI feature needs a fallback ladder: an in-browser model first, then the owner's RTX 3080, then a cloud provider on the visitor's own key. Cloud has filled the gaps cheaply. Gemini Live streams audio and video for about **$0.025 a minute**, Claude Haiku 5.5 costs **$0.10 per million input tokens**, and Nano Banana photo edits cost about **$0.03**. Some paths have closed: OpenAI shut down the Sora API in September 2026, Chatterbox TTS is unmaintained, and WebNN is off by default in Chrome.

The ranked recommendation is to build in this order:
1. An "Ask the camera" helper.
2. An on-device voice layer, which also removes the current dependency on Google for speech.
3. A realtime conversation partner.
4. A viral "make something of me" photo loop.
5. A music practice coach.
6. A kitchen lens.

Much of the evidence comes from vendor demos and secondary benchmarks. None of the browser vision-language models (VLMs) or 3080 sidecar models has been measured on Singularity's target devices.

## Desktop Chrome now ships a multimodal model, and WebGPU reaches every engine

Chrome now has four built-in AI APIs on stable desktop:
- **Translator, Language Detector and Summarizer**, all from Chrome 138 ([Chrome built-in APIs](https://developer.chrome.com/docs/ai/built-in-apis)).
- **The Prompt API**, stable for the web in **Chrome 148**, which rolled out in May 2026 ([Prompt API](https://developer.chrome.com/docs/ai/prompt-api); [Chrome at I/O 2026](https://developer.chrome.com/blog/chrome-at-io26?hl=en)).

The Prompt API is the important one for Singularity because of what it accepts. `expectedInputs` takes text, images and audio, and an image can be an `HTMLVideoElement` (its current frame), a `VideoFrame`, a canvas or an `ImageBitmap`. `responseConstraint` takes a JSON Schema, so the model answers in a shape the app can parse ([Prompt API](https://developer.chrome.com/docs/ai/prompt-api)).

In practice a node can hand the live camera to Gemini Nano and get back something like `{object, text_on_label, next_step}`, with no key, no cost and no network. It has five limits:
- **Audio input requires a GPU.**
- **Sessions cannot run in Web Workers.**
- Only English, Japanese, Spanish, German and French are supported.
- If the model is not yet downloaded, the first `create()` needs a user click ([Prompt API](https://developer.chrome.com/docs/ai/prompt-api); [Get started](https://developer.chrome.com/docs/ai/get-started)).
- On the web, sampling controls are still in an origin trial.

Writer, Rewriter and Proofreader remain trials ([Chrome built-in APIs](https://developer.chrome.com/docs/ai/built-in-apis)). The Translator API also reached Android in Chrome 161, which helps the Live Translator on phones.

The hardware gate decides who gets the built-in model. Every Gemini Nano API needs:
- Windows 10/11, macOS 13+, Linux, or a Chromebook Plus.
- **More than 4 GB of VRAM, or 16 GB of RAM and 4 cores.**
- **At least 22 GB free on the profile volume.** Chrome deletes the model if free space drops below 10 GB.

The APIs are **not supported on Android, iOS or regular ChromeOS** ([Get started](https://developer.chrome.com/docs/ai/get-started)). For Singularity this has two consequences. First, every phone visitor, including the Rep Coach user with a phone on the floor, falls through to another path. Second, AGENTS.md records about 6 GB free on the owner's disk, so the owner's own machine may not be able to download Gemini Nano for testing.

Edge's picture differs. On 19 November 2026 Edge exposed the same `LanguageModel` global as an origin trial, backed by its own **Aion-1.0-Instruct (2.3B, open weights)** model ([Edge blog](https://blogs.windows.com/msedgedev/2026/11/19/hybrid-intelligence-on-the-web-introducing-aion-instruct-and-prompt-api-in-microsoft-edge/)). Prompts will need testing in each browser. Firefox and Safari expose no built-in LLM to pages at all. Apple's Foundation Models framework is native Swift only ([WWDC26 State of the Union](https://developer.apple.com/videos/play/wwdc2026/102/)).

The cross-browser path is model runtimes on WebGPU, which now ships in every engine:

| Engine | WebGPU status (Oct 2026) |
|---|---|
| Chrome / Edge | Windows, macOS, ChromeOS, Android 12+. Linux partly: Intel Gen12+, and NVIDIA on Wayland |
| Safari 26 | macOS, iOS, iPadOS, visionOS, on by default |
| Firefox | Windows (141), macOS (145/147). Linux Nightly only, Android behind a flag |

Source: [gpuweb Implementation Status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status). Subgroup operations work only in Chromium ([caniuse](https://caniuse.com/wf-webgpu-subgroups)), so the same model will probably run slower on Safari.

WebNN is not an option. Chrome's origin trial ended on 11 August 2026, and the flag defaults to off in M155 ([webnn issue #964](https://github.com/webmachinelearning/webnn/issues/964)).

**Transformers.js v4** is the broadest runtime for this cross-browser path ([transformers.js releases](https://github.com/huggingface/transformers.js/releases)). In 2026 it added:
- tool calling (4.2.0);
- experimental JSON-schema structured output and **WebGPU on Safari 26+** (4.3.0);
- **EmbeddingGemma 2 multimodal embeddings** (4.3.1);
- **LFM3-VL** (4.3.2).

It already covered SAM2/SAM3/EdgeTAM segmentation and Supertonic TTS (from 3.8.0), Moonshine and Parakeet speech recognition, and LightOnOCR and GLM-OCR.

The speeds are real on strong hardware: **GPT-OSS 20B runs at about 60 tokens/s on an M4 Pro Max** ([HF blog](https://huggingface.co/blog/transformersjs-v4)). On devices limited to WASM they collapse to 1–3 tokens/s ([DEV](https://dev.to/jtorchia/i-ran-gemma-in-the-browser-no-api-keys-and-it-broke-my-brain-9m1)).

Two other options exist:
- **Kokoro (82M)** runs TTS in the browser on WebGPU or WASM ([kokoro-js](https://app.unpkg.com/kokoro-js@1.2.1/files/README.md)).
- **LiteRT-LM.js**, Google's early-preview WebGPU path for Gemma 4, is reported at around 75 tokens/s for Gemma 4 E2B on a top-end MacBook ([LiteRT-LM Web API](https://developers.google.com/edge/litert-lm/js); [Redlinesoft](https://blog.redlinesoft.net/posts/on-device-ai-in-browser-litert-lm-webgpu/)).

The practical rule for share links is to keep models small. Speech, TTS and segmentation models download tens of megabytes, which works for a share link. A 2–4B LLM is 1–3 GB and needs an explicit "download the brain" step.

### Capability APIs stay Chromium-first, while iPhone gains WebGPU and `<model>`

The non-AI platform APIs add reach in specific places.

**Desktop Chromium only:**
- **Element Capture** and **Region Capture** restrict a screen capture to one DOM element ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Capture_API/Element_Region_Capture); [blink-dev](https://groups.google.com/a/chromium.org/g/blink-dev/c/WYQ4juHM4HM/m/Dajp3IfcCQAJ)).
- **Captured Surface Control** (Chrome 136) lets a page scroll and zoom a tab it is capturing ([Chrome for Developers](https://developer.chrome.com/docs/web-platform/captured-surface-control)).
- Together they make a "watch this part of my screen and coach me" tool possible.

**Now in every engine:**
- **WebTransport** shipped in Safari 26.4 and is an Interop 2026 focus area. That makes low-latency datagrams of pose or audio data to a server viable in every engine ([WebKit 26.4](https://webkit.org/?p=17862); [Interop 2026](https://web.dev/blog/interop-2026)).

**Identity:**
- The **Digital Credentials API** (Chrome 141, Safari 26.0) lets a site ask a phone wallet for a verified attribute such as "over 18" ([Chrome blog](https://developer.chrome.com/blog/digital-credentials-api-shipped)).
- Safari 26.4 added **WebAuthn PRF**, which can derive per-user encryption keys from a passkey ([WebKit 26.4](https://webkit.org/?p=17862)).

**Apple's spatial web:**
- Apple's spatial bet is the **`<model>` element**, now on iOS, iPadOS and macOS in Safari 27, not WebXR AR ([WebKit WWDC26](https://webkit.org/blog/17967/news-from-wwdc26-webkit-in-safari-27-beta/)).
- So AI-generated 3D reaches iPhones as a USDZ file the visitor can spin.

**Limits on iPhone:**
- There is no WebXR, Web Bluetooth, WebUSB or Web NFC.
- Push works only for Home Screen web apps ([MagicBell](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide)).

**Origin trials:**
- **WebMCP** (origin trial from Chrome 149) lets a page publish structured tools that browser agents such as Gemini in Chrome can call ([Chrome at I/O 2026](https://developer.chrome.com/blog/chrome-at-io26?hl=en)).

On-device Web Speech recognition (`processLocally`) is still a poor bet for Singularity. Its Chrome milestone is sourced only secondarily ([Modern Web Weekly](https://modernwebweekly.substack.com/p/on-device-speech-recognition-in-pwas)), and AGENTS.md records it crashing the Playwright tab. Model-based speech recognition in transformers.js avoids that API entirely.

## Cloud realtime voice now costs about two cents a minute

Since Singularity already calls `claude-opus-5-5`, much of the new Claude capability is a request flag away. Current prices per million tokens (MTok) are:

| Model | Input / output per MTok |
|---|---|
| Opus 5.5 | $4 / $20 |
| Sonnet 5.5 | $2 / $10 |
| **Haiku 5.5** | **$0.10 / $0.50** (prompts up to 100K tokens) |

Source: [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing).

Haiku's price makes frequent camera commentary cheap. Other relevant features, all priced on the same page:
- Web search costs **$10 per 1,000 searches**.
- Fast mode doubles the price for **up to 2.5x output speed**.
- Managed Agents cost **$0.08 per session-hour** plus tokens.

PDF input (600 pages), citations, the Files API and structured outputs are all GA ([PDF support](https://platform.claude.com/docs/en/build-with-claude/pdf-support.md); [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs.md)). Code execution can return generated `.pptx`, `.docx` and chart files, such as a workout report or a speech-feedback PDF ([Code execution](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool.md)).

Three Opus 5.5 constraints matter for new nodes ([Migration guide](https://platform.claude.com/docs/en/about-claude/models/migration-guide.md)):
- Thinking cannot be disabled.
- A forced `tool_choice` returns a 400, so use strict tools with `auto` or structured outputs.
- Refusals arrive as `stop_reason: "refusal"`, so check it before reading the content.

Anthropic has no realtime speech API, so voice features must pair Claude with separate speech-to-text (STT) and TTS ([Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)).

Realtime voice is where cloud pricing moved most:

| API | Price | Browser connection |
|---|---|---|
| **Google Gemini Live** | Audio in about **$0.005/min**, audio out about **$0.018/min**, video in about **$0.002/min** | WebSocket, with ephemeral tokens minted by the server |
| OpenAI Realtime (`gpt-realtime-2.1`) | About **$0.06–0.24/min**; the mini model about **$0.02–0.05/min** (third-party figures) | WebRTC, with server-minted client secrets |

Sources: [Google AI Studio pricing](https://aistudio.google.com/docs/pricing); [gemini-live-api-examples](https://github.com/google-gemini/gemini-live-api-examples/blob/main/gemini-live-ephemeral-tokens-websocket/README.md); [OpenAI Realtime guide](https://developers.openai.com/api/docs/guides/realtime); [Forasoft](https://www.forasoft.com/blog/article/openai-realtime-api-pricing).

The Hono server would only mint tokens, which fits the `OWNER_TOKEN` and bring-your-own-key model. A July 2026 flaw is a warning, though: tokens minted without locked config let clients inject tools. The fix is to set `live_connect_constraints` at mint time ([GBHackers](https://gbhackers.com/google-gemini-live-api-flaw/)). Both vendors now sell live speech-to-speech translation models. Google's costs about $0.005/min in and $0.03/min out ([Google AI Studio pricing](https://aistudio.google.com/docs/pricing)), which competes directly with Singularity's text-only Chrome Translator.

Generative media changed shape:
- **Video.** OpenAI **shut down the Videos API and Sora 2 on 24 September 2026 with no replacement** ([OpenAI deprecations](https://developers.openai.com/api/docs/deprecations)). Veo 3.1 runs about $0.05–0.40/s by tier (third-party, [CloudZero](https://www.cloudzero.com/blog/veo-3-pricing/)), and `gemini-omni-1.2-flash` about $0.07/s at 720p ([Google AI Studio pricing](https://aistudio.google.com/docs/pricing)).
- **Images and music.** Nano Banana 3 edits cost **$0.034 at 1K**, and **Lyria 3.5 makes a full song for $0.08** ([Google AI Studio pricing](https://aistudio.google.com/docs/pricing)).
- **Streaming STT** costs under a cent a minute: AssemblyAI is about $0.0025, Deepgram Flux about $0.0065 ([AssemblyAI](https://www.assemblyai.com/pricing.md); [DIYAI](https://diyai.io/ai-tools/speech-to-text/deepgram-pricing-2026/)).
- **3D worlds.** World Labs' Marble API builds a navigable Gaussian-splat world for about **$1.20–2.50** ([World Labs pricing](https://docs.worldlabs.ai/api/pricing)). Google's `genie-4` streams an interactive world at about $0.10 per second of video ([Google AI Studio pricing](https://aistudio.google.com/docs/pricing)), which makes it a demo, not an everyday tool.
- **Realtime avatars** run about $0.08–0.37/min, all third-party figures ([talking-avatar.dev](https://talking-avatar.dev/compare/avatar-api-pricing)).

These prices change the economics in both directions. Per-call image, music and speech costs are low enough that a visitor's own key covers heavy use. Realtime voice and video are billed by the minute, so an owner-funded public endpoint would be an open tap. The `OWNER_TOKEN` gate should stay for anything metered per minute.

## The RTX 3080 can host a full voice loop, but only one model family at a time

The open models that fit 10 GB are strongest in speech and portrait animation. They are weakest in video generation and image-to-3D.

**Speech**
- **Parakeet-Realtime-EOU-120m** streams English at 80–160 ms and detects end of turn ([HF](https://huggingface.co/nvidia/parakeet_realtime_eou_120m-v1)).
- **Voxtral Realtime** is Apache 2.0 with latency configurable below 200 ms ([Voxtral Realtime paper](https://arxiv.org/html/2602.11298v1)).
- **Qwen3-TTS** (Apache 2.0, 0.6B/1.7B, 10 languages) offers a **3-second voice clone and about 97 ms streaming latency** ([HF](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base)). That makes it the natural successor to the unverified F5-TTS path in `services/gpu`, and the live consent clip is already longer than 3 seconds.
- **Chatterbox was retired in August 2026** ([GitHub](https://github.com/resemble-ai/chatterbox)). Its Perth watermark on every output is still a good idea to copy for cloned voices.
- Open full-duplex speech-to-speech systems (NVIDIA's VoiceChat, AmphionLive) are research preprints, not products ([arXiv 2609.21967](https://arxiv.org/html/2609.21967v1)).

**Music, image and portrait**
- **ACE-Step 1.5** makes a full song in under 10 s on an RTX 3090 and uses under 4 GB of VRAM ([paper](https://arxiv.org/abs/2602.00744)).
- **LivePortrait** (MIT, about 4.5 GB) lets a webcam face drive any portrait, and **MuseTalk** does realtime lip-sync at 256×256 ([ltx.io roundup](https://ltx.io/blog/open-source-lip-sync-models); [sadtalker.ai](https://sadtalker.ai/open-source-lip-sync-models)).
- **FLUX.2 [klein] 4B** is Apache 2.0 and handles generation, editing and multi-reference "put me in this scene". VRAM claims run from 8.4 GB to about 13 GB, so on a 3080 it needs quantizing ([vdf.ai](https://vdf.ai/blog/best-local-image-generation-models/); [thundercompute](https://www.thundercompute.com/blog/best-open-source-image-generation-models)).
- Realtime camera restyling with **StreamDiffusionV2** reaches 16 FPS at 480p, but on four RTX 4090s ([GitHub](https://github.com/chenfengxu714/StreamDiffusionV2)). A single 3080 is unlikely to feel live.

**Vision and 3D**
- **Depth Anything 3 Small and Base** are Apache 2.0 and under 0.12B parameters. Large, Giant and the splat-producing variants are **CC BY-NC** ([GitHub](https://github.com/ByteDance-Seed/Depth-Anything-3)).
- Image-to-3D (TRELLIS.2 at 16–24 GB) and video generation (HunyuanVideo 1.5 at 14 GB or more, even with offload) belong on fal: **TRELLIS.2 costs $0.05**, **Hunyuan3D v3.1 $0.02**, **SAM 3 segmentation $0.005 per image** and **Wan 3.0 video $0.05/s** ([fal pricing](https://fal.ai/pricing)).
- For a keyless local agent, **Qwen3.5-9B** at 4-bit (about 6 GB) is the most consistent recommendation for tool calling ([vdf.ai](https://vdf.ai/blog/best-local-llm-for-agents-tool-calling/)).

| Job | Best open model for 10 GB | License | Hosted fallback (fal) |
|---|---|---|---|
| Streaming STT | Parakeet-EOU 120M / Voxtral Realtime | NVIDIA Open / Apache 2.0 | Hosted STT under $0.01/min |
| TTS + consented clone | Qwen3-TTS 0.6B/1.7B | Apache 2.0 | Kokoro $0.02/1k chars |
| Music | ACE-Step 1.5 | MIT or Apache (verify) | $0.0002/s |
| Image gen + edit | FLUX.2 klein 4B (quantized) | Apache 2.0 | FLUX.2 Flash Edit $0.005/MP |
| Portrait puppet | LivePortrait | MIT | not priced |
| Depth | DA3 Small/Base | Apache 2.0 | n/a |
| Image-to-3D | none fits | — | TRELLIS.2 $0.05 |

The binding constraint is VRAM. The speech recognizer, a 9B LLM and a TTS model together would roughly fill 10 GB. That estimate comes from parameter counts and has not been measured, but it means the sidecar needs a model-swap or LRU loader before it gains more endpoints.

AGENTS.md adds a second caveat. `services/gpu` has only been dependency-resolved, never installed or run, so every 3080 feature inherits that unverified status. Some license traps need care for public share links:
- **Non-commercial:** Voxtral TTS, OmniVoice, YuE2, FLUX.2 klein 9B and dev, and DA3 Large/Giant.
- **Custom terms:** Moondream's license forbids offering it as a general hosted inference service ([Moondream](https://moondream.ai/models/moondream_3-1_9B_A2B)).

## People want help with the thing in front of them, privately and without a paywall

The demand evidence points away from spectacle and toward practical guidance:
- **ChatGPT:** practical guidance, information seeking and writing make up about 75–80% of conversations, and **non-work use rose above 70%** ([OpenAI](https://openai.com/index/how-people-are-using-chatgpt/); [NBER](https://www.nber.org/papers/w34255)).
- **Claude:** more than 80% of recipe, guidance and creative-writing conversations are personal, and personal use nears half on weekends ([Anthropic, June 2026](https://anthropic.com/research/economic-index-june-2026-report)).
- **Adoption is wide but shallow.** About half of US adults use chatbots, but only about a quarter do so daily ([Pew](https://www.pewresearch.org/short-reads/2026/03/12/key-findings-about-how-americans-view-artificial-intelligence/); [a16z](https://a16z.com/100-gen-ai-apps-7/)).
- **Only 13% of people who pay for one AI product pay for another** ([a16z](https://a16z.com/100-gen-ai-apps-7/)).

So a free, no-account tool that does one everyday job well wins on friction, not price. There is also a sobering signal. Camera, fitness and coaching apps barely appear in the top-100 traffic lists. Either demand is low there, or no product has broken out yet.

Where paid demand is proven, each category has a repeated complaint that a free, private browser tool could answer:

| Category | Demand evidence | Complaint a free, private tool could answer |
|---|---|---|
| Food-photo calorie apps | Cal AI claimed **5M downloads in eight months** ([TechCrunch](https://techcrunch.com/?p=2979629)) | They **underestimate energy by about a third**, Cal AI by 345 kcal on average ([Healio](https://www.healio.com/news/primary-care/20260804/ai-photobased-calorietracking-tools-underestimate-them-by-33); [HealthDay](https://www.healthday.com/health-news/nutrition/how-accurate-are-photo-based-calorie-apps-4-are-put-to-the-test)) |
| Scene description | Be My Eyes reached **1M blind and low-vision users** ([Be My Eyes](https://www.bemyeyes.com/blog/be-my-eyes-announces-major-community-milestones-and-new-services-for-people-who-are-blind-or-have-low-vision/)) | Its AI keeps images for **30 days** ([Be My Eyes](https://www.bemyeyes.com/?p=21194081)) |
| Music practice | Apps charge **$119–150 a year** ([Unstar](https://unstar.app/blog/yousician-simply-piano-flowkey-fender-play-music-learning-apps-ranked-2026)) | **28% of their negative reviews say the app failed to hear correct playing**, and trials auto-convert to annual billing (same source) |
| Language practice | Duolingo Max video calls cost **about $30 a month** ([StoryLearning](https://storylearning.com/duolingo-max-review)) | Price. Duolingo is reportedly moving conversation practice down-market as costs fall ([RuntimeWire](https://runtimewire.com/article/duolingo-ai-video-call-cost-open-models)) |
| Plant ID | PictureThis earns an estimated $1M a month ([Adapty](https://adapty.io/paywall-library/picturethis-plant-identifier/)) | A "dark pattern subscription screen" ([ComplaintsBoard](https://www.complaintsboard.com/picturethis-plant-identifier-b149857)) |

Privacy concern is high and rising. **70% of US consumers worry about data privacy, up from 60%** ([Deloitte](https://www.deloitte.com/us/en/insights/industry/telecommunications/connectivity-mobile-trends-survey.html)), and **65% are more worried than two years ago about their data training AI** ([Verve](https://verve.com/blog/ai-anxiety-is-reshaping-consumer-trust-in-apps/)). No survey found in this research asked directly whether people prefer on-device processing. Still, "nothing leaves this device unless you press a button" lines up with the measured worry, and Singularity already lives by it.

The viral side shows what makes a first ten seconds memorable. The 2025–2026 trends that spread hardest were the Ghibli portraits and the Nano Banana figurines. Each took **your own photo, needed one tap, and produced something you wanted to post** ([Productify](https://productify.substack.com/p/from-ghibli-to-nano-banana-how-ai); [BizzBuzz](https://www.bizzbuzz.news/technology/ghibli-and-nano-banana-the-viral-ai-trends-that-took-over-the-internet-in-2025-1371760)). Sesame's near-human voice demo spread because talking to it was unsettling ([PCWorld](https://www.pcworld.com/article/2623695/i-was-so-freaked-out-by-talking-to-this-ai-that-i-had-to-leave.html)). Singularity's "runs on your own camera" share link matches the copy-the-trend loop better than a generic demo. The lasting features pair that kind of wow with an everyday job.

## Faces, health numbers and emotion scores are where the legal lines sit

Three legal lines bound what the shortlist can do.

**US wellness rules loosened.** The **FDA's January 2026 General Wellness guidance** lets non-invasive products estimate physiological values, even blood pressure, as wellness features. Those products lose that status if they name diseases, use diagnostic thresholds, or raise alarms that direct medical action ([Covington](https://www.cov.com/news-and-insights/insights/2026/01/fda-issues-revised-guidance-on-general-wellness-products); [King & Spalding](https://www.kslaw.com/insights/articles/fda-updates-general-wellness-and-clinical-decision-support-guidance-documents)). Pulse's existing rules already fit this, and the same rules should extend to food estimates and any mobility mode.

**Face geometry is the biggest exposure.** Illinois' biometric privacy law (BIPA) carries **$1,000–5,000 in damages per violation**. In December 2025 the Seventh Circuit affirmed class certification against Amazon's virtual try-on, which allegedly captured face geometry ([Ogletree](https://ogletree.com/insights-resources/blog-posts/virtual-try-on-features-do-they-create-biometric-privacy-concerns-for-retailers); [Duane Morris](https://blogs.duanemorris.com/classactiondefense/2025/12/30/seventh-circuit-affirms-certification-of-bipa-class-comprised-of-customers-who-used-amazons-virtual-try-on-tool/)). Keeping landmarks in the browser and never storing face data server-side is the cheapest defence. Any feature that sends face video to the 3080 or a cloud model needs explicit opt-in and no retention.

**The EU bans some emotion inference.** Since February 2025, the EU AI Act prohibits **inferring emotions from biometric data in workplaces and education**. Emotion inference from text, and personal use outside those settings, fall outside the ban ([FPF](https://fpf.org/blog/red-lines-under-eu-ai-act-unpacking-the-prohibition-of-emotion-recognition-in-the-workplace-and-education-institutions/); [CMS](https://cms.law/en/bgr/legal-updates/eu-commission-issues-guidelines-on-prohibited-ai-practices-part-ii)). So an interview coach should score pace and filler words, not facial "confidence", and should not be sold to employers or schools.

Voice and likeness follow the same logic as the existing guardrail. **ElevenLabs blocks celebrity voice clones and verifies Professional clones** ([ElevenLabs safety](https://elevenlabs.io/safety)). Singularity's live-recorded consent line, bound to one browser, is already stricter than that. It should become the gate for any face or likeness feature too.

The Digital Credentials API could go further. An `age_over_18` check from a phone wallet would bind a cloned voice to a verified adult, not just to a browser. Two other points:
- **Breaking the no-upload promise.** Any cloud vision or realtime feature breaks the "coaches never upload video" promise. So it belongs in new, clearly labelled tools, never silently inside the existing coaches.
- **Zero data retention.** Claude's message threads and Managed Agents are not eligible for zero data retention ([Message threads](https://platform.claude.com/docs/en/build-with-claude/message-threads.md)), which matters for uploaded personal documents.

Three regulatory areas were not researched: the amended COPPA rule, the EU AI Act's Article 50 transparency duties, and whether generated media carries SynthID or C2PA watermarks. Check all three before shipping anything aimed at minors or anything that generates likenesses.

## Ten features ranked for Singularity

The ranking weighs four things: everyday demand, jaw-drop, fit with "one capability is one node", and how much works from a keyless share link. Cost, effort and evidence quality act as penalties. Effort is my rough estimate for one developer who knows the codebase. Each feature below is a node or two, plus, where it is a tool, a screen under `/app/coach/<id>`. Each should use the same fallback ladder: built-in browser AI, then an in-browser WebGPU model, then the owner's 3080, then a cloud provider on the visitor's key.

| # | Feature | Primary compute | Keyless reach | Cost per use | Effort | Evidence |
|---|---|---|---|---|---|---|
| 1 | Ask the camera | Prompt API → transformers.js VLM → Claude Haiku | Desktop Chrome; WebGPU elsewhere | $0 on-device; under 1¢ cloud (est.) | 1–2 wk | Medium |
| 2 | On-device voice layer | Kokoro + Moonshine in browser; Parakeet/Qwen3-TTS on 3080 | All WebGPU browsers | $0 | 1–2 wk | Medium |
| 3 | Conversation partner | Gemini Live (BYO key); local loop on 3080 | Needs key or owner token | ~$0.025/min | 2–3 wk | Medium-low |
| 4 | "Make something of me" + cut-out | SAM3/EdgeTAM in browser; FLUX.2 klein / Nano Banana | Cut-out keyless; edit needs key/3080 | $0–0.034/image | ~1 wk | Medium |
| 5 | Music practice coach | Web Audio DSP in browser; ACE-Step backing tracks | All browsers | $0; ~$0.04/track | 1–2 wk | Medium |
| 6 | Kitchen lens | Node #1 + Hands-free recipes | Same as #1 | Same as #1 | ~1 wk after #1 | Medium |
| 7 | Say-it, wire-it ritual composer + WebMCP | Claude structured outputs; transformers.js tool calling | Claude needs key; WebMCP Chrome OT | A few cents (est.) | ~1 wk | Medium |
| 8 | Snap to 3D | DA3-Small depth; TRELLIS.2/Hunyuan3D on fal; `<model>` | Depth keyless; 3D needs key | $0.02–0.05/object | 1–2 wk | Low-medium |
| 9 | Screen coach | Element Capture + Prompt API / Haiku | Desktop Chromium only | $0 / under 1¢ per frame | ~1 wk | Medium-low |
| 10 | Live portrait puppet | LivePortrait on 3080 | Owner GPU only | $0 marginal | 1–2 wk | Low |

### 1. Ask the camera: point, ask, get a structured answer read aloud

**What the user sees.** The user holds up a medicine box, an appliance panel, a wine label or a sign, taps once and asks a question. A short answer appears beside the object and is read aloud. A badge says whether it ran on this device or in the cloud. The answer arrives as structured JSON, such as label text, the key fact and a next step, so a second tap can hand it to Hands-free or translate it.

**Why it ranks first.** It is the strongest match to how people use AI, which is practical guidance about something in their life. It also answers Be My Eyes' 30-day image retention with a private alternative, and it doubles as an accessibility feature for screen-reader users.

**The tech.** The node calls Chrome's Prompt API with the video frame and a `responseConstraint` schema. Where that is missing it falls back to a small VLM (LFM3-VL or SmolVLM) and an OCR model in transformers.js. With a key it falls back to Claude Haiku 5.5. Web search is optional for "is this product any good", at $0.01 a search. The existing `ai.llm` node already sends a 448 px camera snapshot to Claude, so the cloud path is mostly built. What is new is the on-device tiers and the structured output.

**Support.**
- Gemini Nano: desktop Chrome 148+ on capable hardware.
- Edge: the origin trial, with a different model.
- WebGPU VLM: iPhone and Mac via Safari 26, Android Chrome, and Firefox on Windows and Mac.
- WASM-only devices: too slow, so they get the cloud path.

**Cost.** Zero on-device. On Haiku 5.5, a fraction of a cent per question. That cloud figure is my estimate, since image token counts were not researched.

**Privacy and regulation.** The default should be on-device. A cloud call needs an explicit tap and is labelled.

**Effort.** One to two weeks.

**Thin evidence.**
- No primary in-browser VLM benchmarks were found.
- Gemini Nano's answer quality on labels and small text is unknown.
- Nano supports only five languages.

### 2. On-device voice layer: coaches that listen and talk without Google

**What the user sees.** Coaches talk back with a consistent, natural voice: rep counts, posture nudges and translations read aloud. Speaking Coach and Hands-free work in Safari and Firefox for the first time, with nothing going to Google.

**The tech.** Two new nodes:
- **`audio.tts-local`** runs Kokoro-82M through kokoro-js. It needs no key and has 54 fixed voices, with no cloning ([Cekura](https://www.cekura.ai/blogs/open-source-tts)).
- **`audio.stt-local`** runs Moonshine (English only, 6–61 MB) or Whisper-tiny in transformers.js ([offlinetts.com](https://offlinetts.com/blog/browser-speech-recognition-whisper-comparison/)).

For the owner, the 3080 can serve Parakeet-EOU and Qwen3-TTS. Qwen3-TTS also replaces F5-TTS for consented clones in ten languages.

**Why it ranks second.** It is plumbing, not spectacle. But it makes features #1 and #3 keyless, fixes a documented cross-browser gap, and avoids the `processLocally` API that crashed tests.

**Support.** Any WebGPU browser, with a slower WASM fallback.

**Cost.** Zero, plus a first-visit download of tens of megabytes.

**Privacy.** It strengthens the privacy story. Screens could change "speech goes through Google" to "speech stays on this device".

**Effort.** About a week per direction.

**Thin evidence.**
- Kokoro's "10 s of audio in about 1 s" comes from an informal demo.
- Local speech recognition is English-first unless Whisper is used.
- No measurements exist on mid-range phones.

### 3. Conversation partner: role-play a language or an interview, out loud

**What the user sees.** The user picks a scenario, such as ordering in Spanish, a job interview or a hard conversation, and talks. A natural voice answers with sub-second turns. Speaking Coach's existing delivery metrics (pace, fillers, pauses) score the user's side, and a transcript with corrections follows.

**Demand.** This is the Duolingo Max job at about $30 a month, and the Sesame-style "you have to hear this" moment.

**The tech.** It uses Gemini Live over WebSocket with ephemeral tokens minted by Hono and locked with `live_connect_constraints`. Audio only is the default; camera video would be an explicit opt-in. OpenAI Realtime over WebRTC is the premium alternative at roughly 5–10x the price. For the owner, a local loop of Parakeet-EOU, Qwen3.5-9B and Qwen3-TTS fits the 3080 only if nothing else is loaded.

**Support.** Any modern browser with a mic.

**Cost.** About $0.025 a minute on Gemini Live, so about $0.25 for a ten-minute session.

**Privacy and regulation.**
- Voice audio goes to Google, so the screen must say so.
- Delivery scoring must stay on text and audio features, not facial emotion, to remain outside the EU workplace and education ban.
- Do not market it to employers or schools.

**Effort.** Two to three weeks.

**Thin evidence.**
- No measured end-to-end latency was found for either API.
- Several OpenAI prices are third-party figures.
- Gemini's ephemeral-token API version is unclear in the sources.

### 4. "Make something of me" edits with a live cut-out

**What the user sees.** The user taps their own silhouette to lift it out of the camera feed live, then picks a trend such as figurine, Ghibli-style, miniature world or poster. A few seconds later they get a postable image and a share link that says "try this on yourself".

**Why it fits.** It copies the exact mechanics of the two biggest viral trends, and Singularity's share links supply the copy-the-trend loop.

**The tech.**
- **Segmentation:** SAM3 or EdgeTAM in transformers.js, keyless, feeding the WebGL scene. Or MediaPipe's segmenter.
- **Edit:** FLUX.2 klein 4B on the 3080 through the existing `ai.imagegen` provider path, or fal's FLUX.2 Flash Edit at $0.005 per megapixel, or Nano Banana 3 at $0.034.

**Support.** The cut-out runs on any WebGPU browser. The edit needs the owner token or a visitor key.

**Privacy and regulation.** The edit uploads a face photo. Process and discard it, store no face geometry (BIPA), and block edits of other real people's faces by reusing the consent pattern.

**Effort.** About a week, since the provider layer and image node exist.

**Thin evidence.**
- FLUX.2 klein's VRAM figures conflict.
- No measured 3080 speeds exist.
- Viral success depends on trend timing that no source can predict.

### 5. Music practice coach: tuner, pitch trainer and rhythm check

**What the user sees.** A full-screen tuner and singing-pitch trainer. The aura colour shows how close the user is to the note, a confidence meter admits when the room is too noisy to judge, and there is no signup or trial. An optional "backing track" button generates a short accompaniment in the chosen key.

**Why it ranks here.** It has proven paid demand ($120–150 a year), and its top complaint, failing to hear correct playing (28% of bad reviews), is exactly what an honest confidence display addresses. It reuses the mic service and the audio-reactive visuals.

**The tech.**
- **Pitch detection:** classic DSP in an AudioWorklet. No model is needed, so it works in every browser.
- **Backing tracks:** ACE-Step 1.5 on the 3080, or fal at about $0.04 for three minutes, or Lyria 3.5 at $0.08 a song.

**Cost.** Zero for the coaching. Cents for generated tracks.

**Privacy.** Audio never leaves the device unless the user asks for a track.

**Effort.** One to two weeks.

**Thin evidence.**
- The complaint statistics come from a roundup with competitor-sponsored content.
- Browser pitch accuracy in real rooms was not researched.
- ACE-Step's license needs checking in its repo.

### 6. Kitchen lens: fridge to recipe, with honest calorie ranges

**What the user sees.** The user points the camera at the open fridge or a plate. Ingredients are listed, a recipe is suggested and loaded into Hands-free's gesture-driven recipe mode, and any energy estimate appears as a range. The tool asks about oils, sauces and portion size before it narrows the range.

**Why it fits.** It targets the food-photo category's documented weakness of undercounting by about a third. Recipes are one of the most personal AI uses.

**The tech.** It is the Ask-the-camera node with a recipe schema, plus existing Hands-free content.

**Regulation.** Wellness framing only: no diet-disease claims, no targets that direct medical action.

**Effort.** About a week once #1 exists.

**Thin evidence.** No source measured VLM ingredient or portion accuracy.

### 7. Say-it, wire-it ritual composer, plus WebMCP page tools

**What the user sees.** The user types or says "make my hands throw sparks when I smile and narrate what I'm holding". A ritual graph wires itself in the editor, ready to remix and share.

**Why it fits.** It is the most direct demonstration of "extensible". The node registry's zod schemas already describe every param.

**The tech.** Claude with structured outputs or strict tools (not forced `tool_choice`, which returns a 400 on Opus 5.5), validated against the real registry the way the built-in ritual test does. transformers.js v4 tool calling is a keyless, lower-quality fallback. Separately, WebMCP can expose "start Rep Coach", "load ritual" and "set param" as page tools for browser agents.

**Support.** WebMCP is a Chrome 149 origin trial.

**Cost.** A few cents per composition on Opus 5.5. This is my estimate.

**Effort.** About a week.

**Thin evidence.** Local-model graph quality is untested.

### 8. Snap to 3D: lift an object or a room into the scene

**What the user sees.** The user photographs a mug, a shoe or a toy, and a spinning 3D model drops into the WebGL scene. On iPhone it opens as a `<model>` they can turn in their hand.

**The tech.**
- **Live depth:** DA3-Small or Base (Apache) gives live depth for occlusion and parallax, in the browser or on the 3080.
- **3D object:** TRELLIS.2 ($0.05) or Hunyuan3D v3.1 ($0.02) on fal. A USDZ conversion is needed for `<model>`.
- **Walk-through world:** Marble at about $1.20 per world is the bigger jaw-drop.

**Why it ranks eighth.** It scores high on jaw-drop and low on everyday use.

**Effort.** One to two weeks.

**Thin evidence.**
- Generation latency was not found for any of the services.
- The AMD acquisition report on World Labs is single-sourced.

### 9. Screen coach: rehearse against your own slides

**What the user sees.** Speaking Coach captures only the slide element (Element Capture) while the user rehearses. Every few seconds it notes when the user drifts from what the slide says or rushes a dense slide.

**The tech.** The capture uses `getDisplayMedia` plus `restrictTo()`. Frames go through `latestWins()` to the Prompt API, or to Haiku with a key.

**Support.** Desktop Chrome and Edge only, with no phone path.

**Cost.** Zero, or under a cent per frame. This is my estimate.

**Effort.** About a week.

**Thin evidence.** No source shows the Prompt API reading slide text reliably.

### 10. Live portrait puppet

**What the user sees.** The user's face drives a painting or an old family photo in real time.

**Why it ranks last.** It is a strong jaw-drop for rituals but not an everyday tool.

**The tech.** LivePortrait (MIT, about 4.5 GB) on the 3080.

**Privacy and regulation.** Driving frames go to the server, so this belongs in the playground, not the coaches. The source photo needs the consent pattern. No face data may be stored (BIPA).

**Effort.** One to two weeks, on top of making the sidecar actually run.

**Thin evidence.** Realtime speed on a 3080 is unmeasured.

### Smaller ideas that did not make the ten

These are cheap extensions with weaker demand evidence:
- **A mobility and range-of-motion mode for Rep Coach.** No category leader exists, and Kemtai proves webcam delivery ([Laptop Mag](https://www.laptopmag.com/reviews/kemtai-adaptive-home-exercise-platform)).
- **A silent body-doubling room built on Desk Guardian.** Focusmate shows loyal demand but mixed efficacy evidence ([Neurolaunch](https://neurolaunch.com/focusmate-review/)).
- **Passkey-PRF encrypted history sync.**
- **A Digital Credentials age check in front of voice cloning.**

Avoid the following:
- Anything that depends on Sora, WebNN or Chatterbox.
- Non-commercial weights on the public server.
- Face-based "engagement" or "confidence" scores.
- Per-minute cloud features funded by the owner's keys without the token gate.

## Conclusion

The six existing tools treated the camera as a sensor that yields numbers. The December 2026 platform lets it yield judgments as well: "this label says take two daily", "your pitch is 20 cents flat". The cheapest place to produce those judgments is the visitor's own device. That turns Singularity's core architectural move into a **four-tier fallback ladder**: built-in browser AI, then an in-browser WebGPU model, then the owner's 3080, then a cloud provider on the visitor's key. It belongs as a `backend` param on each new node, with an on-screen badge saying where the work ran. The ladder protects the share-link promise, and the badge is itself a product feature, aimed at the 70% of people worried about their data.

The weakest link is not capability but measurement. Every quality and speed figure behind the top-ranked features comes from vendor demos, high-end Macs or multi-GPU rigs. The test harness runs software GL at about 2.5 fps, and the GPU sidecar has never run. Before building any of these, spend a few days on a small benchmark page on real hardware: a mid-range Android phone, an iPhone on Safari 26, a typical Windows laptop and the 3080. Measure Gemini Nano availability, VLM latency and accuracy on labels, Kokoro and Moonshine speed, and sidecar VRAM. That page would turn this ranking from informed guesswork into a plan.
