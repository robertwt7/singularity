# In-browser AI as of December 2026: built-in browser AI APIs and client-side model runtimes

Research date: 2026-12-14. "Share-link viable" means it works for an anonymous visitor arriving from a link, with no API keys and nothing server-side beyond static files or model downloads.

## 1. Chrome / Edge built-in AI APIs: status, platforms, hardware, limits

### Takeaway
Chrome now ships four built-in AI APIs to stable on desktop: Translator, Language Detector, Summarizer (all Chrome 138) and the **Prompt API with image and audio input plus JSON-schema output (Chrome 148, May 2026)**. Writer, Rewriter and Proofreader are still trials. Every Gemini Nano-backed API is desktop-only (Win/Mac/Linux/Chromebook Plus) and has heavy hardware gates: more than 4 GB VRAM or 16 GB RAM, plus 22 GB free disk. They are share-link viable only as a progressive enhancement. Edge uses its own model (Aion-1.0-Instruct, 2.3B) and runs the Prompt API as an origin trial.

### Cited Findings
**Chrome status table (page updated 2 Dec 2026)**
- Translator API: stable on desktop from Chrome 138 and on Android from Chrome 161 (excludes Android WebView and Automotive). Language Detector: stable on desktop from Chrome 138 and on Android from Chrome 157. Summarizer: stable from Chrome 138. — [Chrome built-in APIs](https://developer.chrome.com/docs/ai/built-in-apis)
- Writer API and Rewriter API: listed as "Developer trial" (Intent to Experiment) for both web and extensions, with no stable version. — [Chrome built-in APIs](https://developer.chrome.com/docs/ai/built-in-apis)
- Proofreader API: the table says "Developer trial", while its own doc page (published Sep 2025, no later update date) says "origin trial, running in Chrome 141 to 145". On localhost it needs `chrome://flags/#proofreader-api`, and `includeCorrectionTypes` / `includeCorrectionExplanation` are unsupported. — [Chrome built-in APIs](https://developer.chrome.com/docs/ai/built-in-apis); [Proofreader API](https://developer.chrome.com/docs/ai/proofreader-api). The 141–145 trial window has passed, so the current status is unclear (see Gaps).
- Prompt API: stable for the web in Chrome 148. In extensions the base API has been available since Chrome 138, with sampling params added in 148. On the web, sampling parameters (`samplingMode`, seven enum values from "most-predictable" to "most-creative") are in an **origin trial**. Extensions get raw `topK`/`temperature`. — [Prompt API doc, updated 21 Oct 2026](https://developer.chrome.com/docs/ai/prompt-api). The built-in-APIs overview prose still says "only for Chrome Extensions", which contradicts its own table; the table and the Prompt API doc agree on 148 for the web.
- Prompt API stable rollout date: 5 May 2026. — [Mint Security case study](https://www.mint.security/blog/beware-of-the-tiny-agents-in-your-browser-a-chrome-prompt-api-case-study) (secondary). One news site credits Chrome 138, which looks wrong. — [Luminus Newsroom](https://news.luminustools.org/news/google-chrome-native-prompt-api-shipped-stable)
- Google I/O 2026: "Prompt API is stable" (Chrome 148) with "multimodal inputs", "reliable JSON" and "expanded language support". The same keynote introduced a **"Gemma 197M" ultra-efficient expert model** to transparently power task APIs such as the summarizer, and a **WebMCP** origin trial starting in Chrome 149 that exposes structured page tools to browser agents. — [Chrome at I/O 2026](https://developer.chrome.com/blog/chrome-at-io26?hl=en)

**Prompt API details**
- The model is Gemini Nano, downloaded separately the first time an origin uses the API. — [Prompt API](https://developer.chrome.com/docs/ai/prompt-api)
- Input types (`expectedInputs`) are text, image and audio; output is text only. Accepted audio: `AudioBuffer`, `ArrayBufferView`, `ArrayBuffer`, `Blob`. Accepted visuals: `HTMLImageElement`, `SVGImageElement`, `HTMLVideoElement` (current frame), `HTMLCanvasElement`, `ImageBitmap`, `OffscreenCanvas`, `VideoFrame`, `Blob`, `ImageData`. **Audio input requires a GPU.** — [Prompt API](https://developer.chrome.com/docs/ai/prompt-api)
- Languages: en, ja, es, de, fr ("more in development"). An unsupported language throws `NotSupportedError`. — [Prompt API](https://developer.chrome.com/docs/ai/prompt-api)
- Context: `session.contextWindow` and `session.contextUsage` report it, and no fixed token count is documented. On overflow the oldest turns are dropped (the system prompt is kept) and a `contextoverflow` event fires. If a single prompt can't fit, the call throws `QuotaExceededError`. — [Prompt API](https://developer.chrome.com/docs/ai/prompt-api)
- Structured output: `responseConstraint` takes a JSON Schema (a regex is also mentioned). The schema costs context tokens, and `omitResponseConstraintInput` skips sending it. — [Prompt API](https://developer.chrome.com/docs/ai/prompt-api)
- Also supports `promptStreaming()`, `clone()`, `append()` and initial prompts. **Not available in Web Workers.** Cross-origin iframes need `allow="language-model"`. The doc says nothing about tool calling. — [Prompt API](https://developer.chrome.com/docs/ai/prompt-api)

**Hardware and OS gates for all Gemini Nano APIs (Prompt, Summarizer, Writer, Rewriter, Proofreader)**
- OS: Windows 10/11, macOS 13+, Linux, or ChromeOS on Chromebook Plus (Platform 16389.0.0+). **Not supported on Android, iOS or regular ChromeOS.** — [Get started](https://developer.chrome.com/docs/ai/get-started)
- Disk: at least 22 GB free on the profile volume. If free space falls below 10 GB the model is deleted. — [Get started](https://developer.chrome.com/docs/ai/get-started)
- Compute: a GPU with more than 4 GB VRAM, **or** a CPU with 16 GB RAM and 4+ cores (the Proofreader page phrases it as GPU or CPU). An unmetered network is needed for the first download only. — [Get started](https://developer.chrome.com/docs/ai/get-started); [Proofreader API](https://developer.chrome.com/docs/ai/proofreader-api)
- Model download size is not published. The docs call it "significantly smaller" than 22 GB, and `chrome://on-device-internals` shows it. — [Get started](https://developer.chrome.com/docs/ai/get-started)
- When `availability()` returns "downloadable" or "downloading", `create()` needs a user activation (click, tap or key press). — [Get started](https://developer.chrome.com/docs/ai/get-started)
- No data is sent to Google during use. — [Prompt API](https://developer.chrome.com/docs/ai/prompt-api)

**Edge**
- 19 Nov 2026: Edge replaced Phi-4-mini with **Aion-1.0-Instruct (2.3B params, open weights on Hugging Face)** as its built-in model, and the **Prompt API moved from Canary/Dev developer preview to an origin trial on live sites**. Edge also offers a "hybrid" switch to a configured cloud provider, plus task models for writing assistance, summarization, language detection, translation and on-device speech recognition. — [Edge blog, 19 Nov 2026](https://blogs.windows.com/msedgedev/2026/11/19/hybrid-intelligence-on-the-web-introducing-aion-instruct-and-prompt-api-in-microsoft-edge/)
- Microsoft Learn says Aion is a prerelease, CPU-capable model enabled by a flag in Edge Canary/Dev 150.0.4070+ and that Phi-4-mini is the default otherwise. This text predates the 19 Nov blog post. The Prompt API first appeared as a developer preview in Edge 138.0.3309.2. — [MS Learn Prompt API](https://learn.microsoft.com/en-us/microsoft-edge/web-platform/prompt-api); [Edge blog May 2025](https://blogs.windows.com/msedgedev/2025/05/19/introducing-the-prompt-and-writing-assistance-apis/)

### Inferences
- Chrome and Edge both expose the `LanguageModel` global, but the models behind it differ (Gemini Nano vs Aion). Prompts and quality need per-browser testing.
- For Singularity, the Prompt API's **image input from `HTMLVideoElement`/`VideoFrame`** means a camera frame can go straight to a local VLM with a JSON-schema answer, at no cost and with no key. Examples: "what exercise is this?", "read this label", "describe my posture". It suits an on-demand, button-triggered `latestWins()` node, not per-frame use.
- **Audio input** (needs a GPU) allows on-device critique of a spoken clip, e.g. Speaking Coach feedback without a server, but only on GPU desktops.
- The hardware gate excludes all phones and many laptops, so every built-in AI feature needs a fallback (transformers.js/LiteRT-LM, or the server provider) or must be labelled "desktop Chrome only". It is share-link viable as an enhancement, not as a baseline.
- The ban on Web Workers means sessions must live on the main thread. That fits the existing engine but means prompts should never be awaited in the frame loop.

### Gaps
- Exact Gemini Nano version and download size (not published), Prompt API context-window token count (only exposed at runtime), and whether tool calling exists on the web (not documented).
- Whether the Proofreader trial was extended past Chrome 145, and whether Writer/Rewriter ran origin trials in 2026. The overview only says "Developer trial". I found no current chromestatus entries in this session.
- Edge's hardware requirements and its Edge version number for the origin trial are not stated in the Nov 2026 post.
- No source confirms whether "Gemma 197M" already backs Summarizer in stable or is still forthcoming.

## 2. Firefox and Safari equivalents

### Takeaway
Neither Firefox nor Safari exposes a built-in LLM, summarizer or Prompt-style API to web pages as of Dec 2026. Apple's Foundation Models framework is native Swift only. Firefox uses local models (Firefox 130+) only for its own browser features. On these browsers, in-page AI means WebGPU/WASM runtimes such as transformers.js, which now supports Safari 26 WebGPU.

### Cited Findings
- Apple's Foundation Models framework is described at WWDC26 as a native Swift API to the on-device Apple Intelligence model. No web or JavaScript exposure was found. — [WWDC26 Platforms State of the Union](https://developer.apple.com/videos/play/wwdc2026/102/); [Apple developer updates](https://developer.apple.com/documentation/updates)
- WebKit's standards position on the Prompt API (issue 495) and the Writer API (issue 393) was recorded as "No signal" in Chrome's 2025 intents. Mozilla's position on Writer is listed as **negative** (mozilla/standards-positions 1067). — [Intent to Experiment: Prompt API](https://groups.google.com/a/chromium.org/g/blink-dev/c/6uBwiiFohAU/m/WhaKAB9fAAAJ); [Intent to Extend Experiment: Writer API](https://groups.google.com/a/chromium.org/g/blink-dev/c/HCSzUSI8kI8/m/A3I4o5YlBAAJ?hl=nl)
- A commentary piece says the Prompt API "isn't available in Firefox or Safari yet, so treat it as enhancement" and that WebKit objected. That WebKit claim is unverified against primary WebKit sources. — [DEV: The Quiet AI War Inside Your Browser](https://dev.to/obetomuniz/the-quiet-ai-war-inside-your-browser-22hd)
- Firefox shipped its first local-AI feature in Firefox 130 and Smart Tab grouping with local AI in Firefox 141. The opt-in "AI Window" assistant uses server-side inference. The author expects WebNN to help local models later. — [Tarek Ziadé, Two Years of Building AI in Firefox (Dec 2025)](https://blog.ziade.org/2025/12/05/two-years-of-ai-at-mozilla/); [Mozilla blog: AI Window](https://blog.mozilla.org/en/firefox/ai-window/)
- A third-party Firefox add-on, AiBrow, runs small local LLMs and exposes a `window.ai`-style API to pages. It is an extension, not a platform feature. — [AiBrow on AMO](https://addons.mozilla.org/id/firefox/addon/aibrow-local-ai-in-the-browser)
- Firefox does implement on-device Web Speech recognition language-pack install (see section 5). — [Modern Web Weekly](https://modernwebweekly.substack.com/p/on-device-speech-recognition-in-pwas)
- Transformers.js 4.3.0 (16 Sep 2026) added **WebGPU support for Safari 26+**. — [transformers.js releases](https://github.com/huggingface/transformers.js/releases)

### Inferences
- For iPhone visitors, the likely majority of mobile share-link traffic, the only viable in-browser AI path is WebGPU/WASM runtimes on Safari 26 (or MediaPipe, which Singularity already uses).

### Gaps
- No primary WebKit or Mozilla source from 2026 on the Prompt API was found. Positions may have changed since the 2025 records.
- No 2026 Mozilla documentation was found for a web-exposed or WebExtension local-ML API (an earlier `browser.trial.ml` experiment existed, per my memory only, unverified this session).

## 3. WebNN status and WebGPU availability (incl. ML features)

### Takeaway
**WebGPU is now in every major engine.** Chrome/Edge ship it on Windows, macOS, ChromeOS, Android 12+ and partly on Linux. Safari 26 ships it on macOS, iOS, iPadOS and visionOS. Firefox ships it on Windows (141) and macOS (145/147), with Linux and Android still Nightly or flag-only. **WebNN is not shippable.** Chrome's origin trial ended (Aug 2026), it is off by default in M155, and it sits behind a flag. Do not build on WebNN.

### Cited Findings
- Chromium WebGPU: Mac, Windows x86/x64 and ChromeOS since Chrome 113. Android 12+ (ARM/Qualcomm/Intel GPUs) since 121, Imagination GPUs on Android 16+ since 139. Linux: Intel Gen12+ since 144, NVIDIA (driver 535.183.01+) on Wayland since 147, other configurations behind a flag. Windows ARM64 is behind a flag. — [gpuweb Implementation Status (edited 2 Oct 2026)](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)
- Firefox WebGPU: Windows since 141. macOS Apple Silicon since 145 (macOS 26+), all macOS versions since 147. **Linux is Nightly-only and Android is flag-only**, with Mozilla expecting both in 2026. — [gpuweb Implementation Status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)
- Safari WebGPU: enabled by default in Safari 26 on macOS, iOS/iPadOS and visionOS. — [gpuweb Implementation Status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)
- Subgroups: Chrome announced subgroups as available in Chrome 134 (Feb 2025). With "shader-f16" plus "subgroups", f16 values can be used in subgroup ops. — [New in WebGPU 134](https://developer.chrome.com/blog/new-in-webgpu-134?authuser=0); experiments started in 128: [New in WebGPU 128](https://developer.chrome.com/blog/new-in-webgpu-128). Caniuse lists subgroups as Chrome/Edge 144+ only, with **Firefox and Safari (incl. 26.5) unsupported**. — [caniuse: WebGPU subgroups](https://caniuse.com/wf-webgpu-subgroups). The two disagree on the Chrome version; both agree Safari and Firefox lack subgroups.
- WebNN in Chrome: the origin trial covered Chrome 147–149 and is "Closed — Complete" (ended 11 Aug 2026). It was re-enabled for M147 on 10 Mar 2026 and disabled again on 27 Mar 2026 over release-blocking issues. Chromestatus still says "Proposed", behind the `web-machine-learning-neural-network` flag. In the M155 branch the stable default is `false` and the trial entry has been removed. webnn.io mentioned a possible "Chrome 160 (TBD) to 164 (TBD)" trial. The Edge trial also expired on 11 Aug 2026. Android was excluded. — [webnn issue #964 (Oct–Nov 2026)](https://github.com/webmachinelearning/webnn/issues/964); [Phoronix: Chrome 146 beta WebNN OT](https://www.phoronix.com/news/Chrome-146-Beta)
- A 2026 guide estimates WebNN as a default production path "in 2027" (one author's opinion). — [utsubo: Frontier Web APIs 2026](https://www.utsubo.com/blog/frontier-web-apis-2026-production-ready)

### Inferences
- WebGPU-backed ML (transformers.js v4, WebLLM, LiteRT-LM) now reaches Chrome desktop and Android, Safari on iPhone and Mac, and Firefox on Windows and Mac. It is share-link viable, with WASM fallback needed for Firefox on Linux/Android and for older GPUs.
- Kernels that rely on subgroups will be Chromium-only, so runtimes may be slower on Safari.
- Singularity's Linux dev box (WSL2) may only get WebGPU behind a flag. The cached Playwright Chromium runs swiftshader, which affects testing (see AGENTS.md).

### Gaps
- Exact shader-f16 support in Safari 26 and Firefox was not found. Memory suggests Safari supports shader-f16, but this is unverified.

## 4. Client-side runtimes and what runs well now

### Takeaway
**Transformers.js v4** (C++ WebGPU runtime built with ONNX Runtime, about 200 architectures, latest 4.3.2 on 28 Oct 2026) is the broadest runtime. It covers LLMs with tool calling and experimental structured output, VLMs, ASR, TTS, SAM2/SAM3/EdgeTAM segmentation, OCR and multimodal embeddings. **LiteRT-LM.js** (early preview) is Google's WebGPU path for Gemma 4 and reportedly succeeds MediaPipe LLM Inference. **WebLLM/MLC** remains a fast option for 1–8B chat LLMs. Usable speed means WebGPU on a decent GPU. WASM-only devices manage only 1–3 tok/s for LLMs.

### Cited Findings
**Transformers.js**
- Release timeline: v4 preview on npm on 9 Feb 2026 ([HF blog](https://huggingface.co/blog/transformersjs-v4)). 4.0.0 on 30 Mar with the new C++ WebGPU runtime and ModelRegistry. 4.0.1/4.1.0 on 23 Apr added Gemma 4, KV-cache improvements and q1/q2 dtypes, and re-enabled SmolVLM. 4.2.0 on 23 Apr added **tool calling** in the text-generation pipeline. 4.3.0 on 16 Sep added **experimental structured output** (JSON schema, JSON object or regex, one sequence at a time), WebGPU on **Safari 26+**, and DeepSeek-V4. 4.3.1 on 7 Oct added **EmbeddingGemma 2 multimodal embeddings (text, image, audio, video)**. 4.3.2 on 28 Oct added LFM3 and **LFM3-VL**. — [transformers.js releases](https://github.com/huggingface/transformers.js/releases)
- Late v3: 3.8.0 added **EdgeTAM, SAM2/SAM3 segmentation and Supertonic TTS**. 3.7.6 added Parakeet CTC ASR. — [transformers.js releases](https://github.com/huggingface/transformers.js/releases)
- Supported model families listed in the releases. LLMs: GPT-OSS, Qwen MoE, DeepSeek v3/V4, Gemma 4, LFM2/LFM3, Cohere Tiny Aya. VLMs: Qwen-VL, Gemma 3 VLM, LFM2-VL, LFM3-VL, SmolVLM, Gemma 4. ASR: Voxtral Realtime, Granite Speech, Cohere ASR, Parakeet CTC, Moonshine. TTS: Chatterbox, Supertonic. OCR: LightOnOCR, GLM-OCR. Embeddings: EmbeddingGemma 2, EuroBERT. — [transformers.js releases](https://github.com/huggingface/transformers.js/releases)
- Performance and size: about 4x speedup for BERT embeddings via the MultiHeadAttention op. **GPT-OSS 20B (q4f16) at about 60 tok/s on an M4 Pro Max.** Support for models over 8B, MoE, MLA and Mamba. The web bundle is 53% smaller, and the standalone `@huggingface/tokenizers` package is 8.8 kB gzipped. The same WebGPU runtime also runs in Node, Bun and Deno. A "Transformers.js V4 demos" collection holds 24 demos. — [HF blog: transformers.js v4](https://huggingface.co/blog/transformersjs-v4)

**LiteRT-LM (Google) and MediaPipe**
- The LiteRT-LM Web/JS API is labelled "Early Preview": text in, text out on WebGPU, npm or CDN, with models loaded from `hf://litert-community/...`. Listed models: Gemma 4 E2B, E4B, 12B, 26B A4B and 31B. It supports a thinking mode, and `getBenchmarkInfo()` returns runtime benchmarks. — [LiteRT-LM Web API](https://developers.google.com/edge/litert-lm/js); [LiteRT-LM overview](https://developers.google.com/edge/litert-lm/overview?authuser=0); [HF gemma-4-e2b-it-litert-lm](https://huggingface.co/litert-community/gemma-4-e2b-it-litert-lm)
- Web speed: Google's blog measured Gemma 4 E2B in Chrome on a MacBook Pro M4 Max ([Google Developers Blog](https://developers.googleblog.com/en/blazing-fast-on-device-genai-with-litert-lm/)). Secondary sources report "up to 76 tok/s decode" on a MacBook Pro and about 75 tok/s for Gemma 4 E2B on an M5 Max (anecdotal). — [Redlinesoft blog](https://blog.redlinesoft.net/posts/on-device-ai-in-browser-litert-lm-webgpu/); [wpnews: five web AI runtimes](https://wpnews.pro/news/web-ai-runtimes-five-ways-to-run-a-language-model-in-the-browser)
- MediaPipe LLM Inference API is reportedly in **maintenance-only mode**, with LiteRT-LM JS as its successor. Its web runtime is WebGPU-only. — [wpnews: five web AI runtimes](https://wpnews.pro/news/web-ai-runtimes-five-ways-to-run-a-language-model-in-the-browser) (secondary, not confirmed on an official page; the LiteRT-LM JS page doesn't mention it)

**WebLLM / MLC**
- WebLLM decodes Llama 3.1 8B (4-bit) at about 41 tok/s and Phi 3.5 mini at about 71 tok/s on an M3 Max (WebLLM paper figures, cited secondarily). — [Pinggy: Run an LLM inside a browser tab, 2026](https://pinggy.io/blog/run_llm_in_browser_webgpu/); [Medium: Inside the Web AI Revolution](https://senoritadeveloper.medium.com/inside-the-web-ai-revolution-on-device-ml-webgpu-and-real-world-deployments-c34abbf22fdb)
- Rough consumer figures: 15–25 tok/s with WebGPU on a modern discrete GPU, and 1–3 tok/s on CPU/WASM (weak source, unspecified model). — [DEV: I ran Gemma in the browser](https://dev.to/jtorchia/i-ran-gemma-in-the-browser-no-api-keys-and-it-broke-my-brain-9m1)

**Speech and TTS models in the browser**
- **Kokoro (82M params)** via `kokoro-js` runs fully in-browser on WebGPU or WASM. The demo claims about 10 s of speech generated in about 1 s on WebGPU (informal). — [kokoro-js README](https://app.unpkg.com/kokoro-js@1.2.1/files/README.md); [r/LocalLLaMA Kokoro WebGPU](https://redlib.hbubli.cc/r/LocalLLaMA/comments/1ijxdue/kokoro_webgpu_realtime_texttospeech_running_100); [HF Space kokoro-webgpu](https://huggingface.co/spaces/motionlabs/kokoro-webgpu/blob/main/README.md)
- KittenTTS runs on WebGPU in an HF Space. HeadTTS is an npm package for in-browser Kokoro TTS with visemes for avatars. — [KittenTTS-WebGPU Space](https://huggingface.co/spaces/shreyask/KittenTTS-WebGPU/blob/main/README.md); [HeadTTS README](https://unpkg.com/@met4citizen/headtts@0.2.0/README.md)
- Whisper Tiny on WebGPU is reported at a 10–15x real-time factor. **Moonshine** (tiny/base) is English-only, 6–61 MB, and built for live on-device transcription. Whisper's fixed 30 s windows make real-time streaming awkward, so tiny or base sizes are recommended for agents. — [offlinetts.com: Browser Speech Recognition in 2026](https://offlinetts.com/blog/browser-speech-recognition-whisper-comparison/) (secondary); [LogRocket: real-time voice AI agent in the browser](https://blog.logrocket.com/how-to-build-a-real-time-voice-ai-agent-in-the-browser)

### Inferences
- **Share-link viability:** every runtime in this section needs no keys. The cost is a first-visit model download (tens of MB for ASR, TTS and segmentation; around 1–3 GB for a 2–4B LLM). The cache persists through the Cache API or OPFS. Good fits for share links are small, fast models (Moonshine, Kokoro, EdgeTAM/SAM, EmbeddingGemma, SmolVLM/LFM-VL). Multi-GB LLMs need an explicit "download the brain" step.
- Ideas these capabilities make feasible for Singularity, still to be validated:
  - click-to-segment ("cut me out") with SAM3/EdgeTAM feeding WebGL effects;
  - an on-device VLM narrating the camera (LFM3-VL or SmolVLM) for accessibility ("what's in front of me");
  - OCR (GLM-OCR or LightOnOCR) that reads a document or recipe card held up to the camera, then drives Hands-free;
  - local Kokoro voices for coaches, so rep counts and nudges need no server;
  - multimodal embeddings (EmbeddingGemma 2) for "find the moment" search over a local session.
- Tool calling plus structured output in transformers.js v4.2/4.3 allows an in-browser agent that drives Singularity's node graph (wire a ritual from a sentence) without Claude keys, at lower quality than Claude.

### Gaps
- No primary, apples-to-apples browser benchmarks for VLMs, OCR, SAM-class or depth models were found in this session. Depth models (e.g. Depth Anything) are not mentioned in the v4 release notes, though transformers.js has long supported depth-estimation (memory, unverified here).
- I did not find current MediaPipe Tasks additions beyond LLM Inference (e.g. new vision tasks in 2026), nor a current status for TensorFlow.js.
- WebLLM's 2026 release status and model list were not checked directly. Its figures come from the paper as cited by secondary blogs.
- ONNX Runtime Web is covered only indirectly, as the backend of transformers.js v4.

## 5. On-device speech recognition and TTS/voice APIs

### Takeaway
The Web Speech API now has an on-device mode: `processLocally`, `SpeechRecognition.available()` and `install()`. Chrome reportedly shipped it in Chrome 139 (Aug 2025) with 17 languages, Firefox implements the install flow, and Edge advertises on-device recognition. It works only after a per-language pack install, and Singularity has seen Playwright Chromium crash on it. Model-based STT and TTS (Moonshine, Whisper, Parakeet, Kokoro, Supertonic, Chatterbox) through transformers.js is the cross-browser fallback.

### Cited Findings
- API shape: the `processLocally` attribute (default false), `SpeechRecognition.available({langs, processLocally})` returning available, downloadable, downloading or unavailable, and `SpeechRecognition.install({langs, processLocally})` returning `Promise<boolean>`. Neither audio nor transcripts leave the device. Pack presence is masked against fingerprinting the same way as the Translator API. — [Web Speech API on-device explainer](https://github.com/WebAudio/web-speech-api/blob/main/explainers/on-device-speech-recognition.md); [MDN install()](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/install_static); [MDN available()](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/available_static)
- Chrome's on-device languages per the explainer: de-DE, en-US, es-ES, fr-FR, hi-IN, id-ID, it-IT, ja-JP, ko-KR, pl-PL, pt-BR, ru-RU, th-TH, tr-TR, vi-VN, zh-CN, zh-TW. — [Web Speech API explainer](https://github.com/WebAudio/web-speech-api/blob/main/explainers/on-device-speech-recognition.md)
- Chrome 139 (Aug 2025) added on-device mode. Chrome refuses `install()` unless `processLocally: true` is passed, while Firefox does not require it. If the pack is missing, `start()` fails with language-not-supported. — [Modern Web Weekly (Danny Moerkerke)](https://modernwebweekly.substack.com/p/on-device-speech-recognition-in-pwas) (secondary, developer testing)
- Edge lists "on-device speech recognition" among its built-in on-device capabilities. — [Edge blog, 19 Nov 2026](https://blogs.windows.com/msedgedev/2026/11/19/hybrid-intelligence-on-the-web-introducing-aion-instruct-and-prompt-api-in-microsoft-edge/)
- Prompt API audio input (GPU only) can transcribe or analyse audio clips locally in Chrome 148+. — [Prompt API](https://developer.chrome.com/docs/ai/prompt-api)
- Chrome I/O 2026 announced desktop "voice typing" with Gemini cleanup as a browser feature, not a web API. — [Chrome at I/O 2026](https://developer.chrome.com/blog/chrome-at-io26?hl=en)
- In-browser model TTS: Kokoro 82M (kokoro-js), Supertonic (transformers.js 3.8.0) and Chatterbox (transformers.js v4). — [transformers.js releases](https://github.com/huggingface/transformers.js/releases); [kokoro-js README](https://app.unpkg.com/kokoro-js@1.2.1/files/README.md)

### Inferences
- Project note: AGENTS.md says `SpeechRecognition.available({processLocally})` crashed the Playwright Chromium tab. That may be specific to the headless or fake-media build, since packs need a real download. Re-test in real Chrome before relying on it, and keep the Google-server fallback with its disclosure.
- No on-device TTS web standard exists beyond `speechSynthesis`, whose voices are OS-dependent. Kokoro-class models give consistent local voices on any WebGPU browser and are share-link viable.
- On-device voice cloning in the browser was not found. Chatterbox (supported in transformers.js v4) can clone voices in its native form, so check its browser build before assuming it does in-browser. Cloning should stay behind Singularity's consent guardrail regardless.

### Gaps
- No official Chrome release note or chromestatus entry confirming the exact milestone or stable status of `processLocally` was retrieved. Chrome 139 comes from a secondary source.
- Safari's support for on-device Web Speech was not found.

## 6. Concrete shipped demos and products

### Takeaway
The public demos are mostly Hugging Face Spaces and webml-community collections (transformers.js v4's 24 demos, Kokoro WebGPU, KittenTTS WebGPU, conversational voice agents), plus Google's LiteRT-LM Chrome demo. Browser vendors' own flagship features (Gemini in Chrome, Edge Copilot, Firefox Smart Tabs) are browser UI, not web APIs. Together they show fully local, keyless voice-in/voice-out agents, 20B-class LLMs on high-end Macs, and live segmentation.

### Cited Findings
- The "Transformers.js V4 demos" collection holds 24 demos. — [HF blog: transformers.js v4](https://huggingface.co/blog/transformersjs-v4) (collection: huggingface.co/collections/webml-community/transformersjs-v4-demos)
- A conversational voice agent on WebGPU is a public Space worker (STT, then LLM, then TTS in-browser). — [HF Space conversational-webgpu worker](https://huggingface.co/spaces/rhadiwib/conversational-webgpu/blob/main/src/worker.js); a guide to building one is at [LogRocket](https://blog.logrocket.com/how-to-build-a-real-time-voice-ai-agent-in-the-browser)
- Kokoro WebGPU and KittenTTS WebGPU are public Spaces, and three.js developers use local Kokoro for NPC dialogue. — [kokoro-webgpu](https://huggingface.co/spaces/motionlabs/kokoro-webgpu/blob/main/README.md); [KittenTTS-WebGPU](https://huggingface.co/spaces/shreyask/KittenTTS-WebGPU/blob/main/README.md); [three.js forum](https://discourse.threejs.org/t/local-browser-tts-with-kokoro-for-npc-dialogue-and-narration/91424)
- One developer built slides that "called their own cues" using in-browser speech recognition. — [davekiss.com: The slides that listened](https://davekiss.com/blog/the-slides-that-listened/)
- Security research on the Prompt API's "tiny agents" in pages shows third parties are already deploying it after the 148 rollout. — [Mint Security](https://www.mint.security/blog/beware-of-the-tiny-agents-in-your-browser-a-chrome-prompt-api-case-study)
- Gemini in Chrome on Android needs 4 GB+ RAM and en-US. It offers auto browse, Skills and Nano Banana image edit, but these are browser features, not page APIs. — [Chrome at I/O 2026](https://developer.chrome.com/blog/chrome-at-io26?hl=en)
- WebMCP (OT in Chrome 149) lets a page expose tools to Gemini in Chrome and other browser agents. — [Chrome at I/O 2026](https://developer.chrome.com/blog/chrome-at-io26?hl=en)

### Inferences
- WebMCP is a cheap, novel hook for Singularity: expose "start Rep Coach", "load ritual X" and "set param" as page tools so a browser agent can drive the app. It is Chrome-only and in origin trial.
- Few public demos combine live camera vision, a local VLM and local TTS in one experience. That gap is where Singularity can stand out.

### Gaps
- I couldn't enumerate the 24 v4 demos by name, or find usage numbers for any in-browser AI product.
- I found no notable consumer products (as opposed to demos) built on the Chrome Prompt API in this session.
