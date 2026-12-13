# Private, local-first AI in the browser with a person's own files and data (as of Dec 2026)

Research notes, 2026-12-14. About 20 searches and fetches. Primary sources (Chrome docs, DuckDB, Hugging Face, OpenAI, arXiv, Blink-dev, SheetJS) are preferred. Weaker sources are flagged. "Chromium-only" and "flagged/trial" are marked wherever they apply.

## 1. Reading personal files in the browser: formats, libraries, size limits

### Takeaway
The parsing side is mature. DuckDB-Wasm, SQLite Wasm, SheetJS, mammoth and pdf.js all run fully client-side. The hard ceiling is memory, not format support: Wasm caps at 4 GB, V8 caps strings at about 512 MB, and iOS Safari tabs get far less. So the realistic target is "a few years of bank CSVs, a PDF statement pile, one mailbox export, loaded in a worker and streamed", not "my whole 50 GB Takeout at once".

### Cited Findings
- **DuckDB-Wasm memory ceiling.** WebAssembly caps memory at 4 GB and browsers may impose stricter limits, so large queries can run out of memory where native DuckDB would not. The docs advise streaming results with `send()` instead of materializing them with `query()`, and reading only the columns and rows you need — [DuckDB Wasm troubleshooting](https://duckdb.org/docs/current/clients/wasm/troubleshoot)
- **DuckDB-Wasm reads only what it needs.** It fetches only the bytes a query needs, which makes large remote Parquet practical — [DuckDB Wasm overview](https://duckdb.org/docs/current/clients/wasm/overview)
- **DuckDB-Wasm persistence on OPFS (DuckDB blog, 18 Sep 2026).**
  - A database at an `opfs://` path "survives reloads and browser restarts". It writes a WAL and checkpoints at 16 MB by default.
  - The result is a standard `.duckdb` file the CLI and Python client can open.
  - Caveats:
    - The npm `latest` build (1.33.1-dev57.0) creates OPFS files but "never writes to them"; pin 1.32.0 or use `next` ≥1.33.1-dev64.0.
    - Each file can have only one handle at a time.
    - DuckDB cannot yet move files into or out of OPFS.
    - "The browser may evict OPFS data under storage pressure or after long inactivity, so keep a durable source of truth elsewhere."
  - [DuckDB blog: Persistent Databases in the Browser with DuckDB-Wasm and OPFS](https://duckdb.org/2026/09/18/opfs-wasm)
- **DuckDB-Wasm threading.** Multithreading needs cross-origin isolation headers and the default is single-threaded. This is a secondary Japanese source, not verified against the official docs — [issoh.co.jp](https://www.issoh.co.jp/tech/details/15379/)
- **SQLite Wasm + OPFS.**
  - The `opfs-sahpool` VFS is the fastest OPFS option and needs no COOP/COEP headers, but allows only one open connection, so a second tab opening the same DB fails.
  - The default `opfs` VFS needs COOP/COEP.
  - [Chrome blog: SQLite Wasm backed by OPFS](https://developer.chrome.com/blog/sqlite-wasm-in-the-browser-backed-by-the-origin-private-file-system); [PowerSync: SQLite persistence on the web](https://powersync.com/blog/sqlite-persistence-on-the-web)
- **PGlite (Postgres in Wasm).**
  - The OPFS access-handle-pool filesystem works only in a Web Worker.
  - PGlite docs list Safari as unsupported for its OPFS backend and recommend the IndexedDB VFS in browsers "at the current time".
  - [PGlite filesystems docs](https://pglite.dev/docs/filesystems)
  - Benchmarks: wa-sqlite is faster purely in memory; PGlite does better on single-row inserts and updates. Both slow down on browser fsync — [PGlite benchmarks](https://pglite.dev/benchmarks)
- **SheetJS (XLSX/CSV).**
  - The limit is engine string length, not rows. V8 / Chrome 106 enforce `0x1fffffe8` (536,870,888) characters.
  - It reads and writes whole files at once.
  - The docs recommend dense mode for large sheets (large sparse sheets "will crash the web browser in some V8 versions") and strongly recommend Web Workers for large files.
  - [SheetJS docs: errors](https://git.sheetjs.com/sheetjs/docs.sheetjs.com/raw/branch/master/docz/docs/09-miscellany/02-errors.md); [SheetJS issue #2908](https://git.sheetjs.com/sheetjs/sheetjs/issues/2908)
- **mammoth.js (DOCX).** It runs in the browser via `mammoth.browser.js`, takes `{arrayBuffer}` and returns HTML through a promise — [mammoth README](https://raw.githubusercontent.com/mwilliamson/mammoth.js/master/README.md)
- **Email.**
  - postal-mime is an RFC822 parser built for browser environments, but it parses one message at a time. An .mbox must be split into messages first.
  - The mbox-specific parsers found (node-mbox, @d4data/mbox-parser) rely on Node streams.
  - [postal-mime](https://github.com/edevil/postal-mime); [node-mbox](https://www.npmjs.com/package/node-mbox)
- **PDF.** Finance Copilot, a local-first finance app, notes that its PDF parser works only on text-based PDFs, not scans. This is a general limit of pdf.js-style text extraction; scans need OCR — [fin-copilot](https://github.com/Abhilash-3107/fin-copilot)
- **iOS memory.** On iOS, Safari tab memory is limited to under 500 MB (measured in the LlamaWeb study) — [arXiv 2605.20706](https://arxiv.org/html/2605.20706)

### Inferences
- Architecture: parse in a Web Worker, normalize everything into one embedded DB (DuckDB-Wasm for analytics such as spending by month, or SQLite Wasm `opfs-sahpool` for app state), and keep the original files as the source of truth.
- DuckDB's own advice is not to trust OPFS as the only copy, so "export / back up to a file" or E2EE sync (section 5) is part of the product, not an extra.
- Singularity already lazy-loads pdf.js 6 with a worker (per AGENTS.md), so PDF statements and documents are the cheapest first format.
- CSV and XLSX via SheetJS or DuckDB's `read_csv` are next. OFX/QIF and ICS are simple text formats that small parsers can handle.
- Phones need a different budget. With iOS tabs under 500 MB, a phone flow should handle one statement or document at a time, not bulk archives.

### Gaps
- No sources were found for browser parsers of OFX/QIF, ICS (e.g. ical.js), EXIF (e.g. exifr) or Google Takeout zip streaming. These are well-known libraries, but none was verified this session.
- No sourced practical "max dataset" number for DuckDB-Wasm on a typical laptop; the docs only give the 4 GB ceiling.
- Whether iOS 26 Safari now supports OPFS in PGlite's sense is not confirmed. PGlite's docs still say Safari is unsupported, while WebKit notes OPFS is unavailable only in Private Browsing, so the sources may conflict or refer to different OPFS APIs (sync access handles vs async).

## 2. Local search over personal data: embeddings, vector search, local RAG quality

### Takeaway
On-device semantic search is solved at the "good enough" level. EmbeddingGemma-300M runs in Transformers.js on WebGPU, with a WASM fallback, and embedding a chunk takes tens of milliseconds on WebGPU. A demo already does fully in-browser semantic search with the model cached in IndexedDB. No rigorous published comparison of local-versus-cloud RAG quality was found.

### Cited Findings
- **EmbeddingGemma model.** The 300M model has an official ONNX build (`onnx-community/embeddinggemma-300m-ONNX`) for Transformers.js, with quantized variants and 768-dim Matryoshka output (truncatable to smaller dimensions) — [Hugging Face blog: Welcome EmbeddingGemma](https://huggingface.co/blog/embeddinggemma); [ONNX model card](https://huggingface.co/onnx-community/embeddinggemma-300m-ONNX)
- **Precision.** The model card warns: "EmbeddingGemma activations do not support fp16 or its derivatives. Please use fp32, q8, or q4" — [ONNX model card](https://huggingface.co/onnx-community/embeddinggemma-300m-ONNX)
- **Query prefixes.** Queries must be prefixed with task templates, e.g. `task: search result | query: ...` — [AlphaSignal write-up](https://alphasignal.ai/model/google-s-embeddinggemma-brings-private-local-search-to-any-browser) (secondary)
- **Working demo.** Guillaume Laforge's demo does fully in-browser semantic search with Transformers.js, "without using a remote server or sending any data remotely", and caches the model in IndexedDB — [glaforge/embedding-gemma-semantic-search](https://github.com/glaforge/embedding-gemma-semantic-search)
- **Speed.** In community runs of the Transformers.js WebGPU embedding benchmark (BERT-class models), batch-1 latency is roughly 10–50 ms on WebGPU versus about 350–530 ms on WASM, varying by device — [Xenova WebGPU embedding benchmark discussions](https://huggingface.co/spaces/Xenova/webgpu-embedding-benchmark/discussions/4)
- **Simon Willison** covered EmbeddingGemma at launch (Sep 2025) — [simonwillison.net](https://simonwillison.net/2025/Sep/4/embedding-gemma/)
- **Transformers.js v4.** The v4 preview landed on npm in February 2026, with a WebGPU runtime rewritten in C++ and compiled to Wasm — [Hugging Face blog: Transformers.js v4](https://huggingface.co/blog/transformersjs-v4)
- **Local RAG examples.**
  - A July 2026 HN Showcase project runs a 1.7B LLM in the browser on a custom 1-bit WebGPU runtime, with local RAG and a 290 MB one-time download — [HN Showcase](https://hnshowcase.com/post/48820583/i-wrote-a-1-bit-webgpu-runtime-to-run-a-1-7b-llm-in-the-brow)
  - A "gemma-rag-webgpu" HF Space demonstrates RAG with Gemma on WebGPU — [HF Space](https://huggingface.co/spaces/huggingworld/gemma-rag-webgpu/blob/main/README.md)
- **Unverified claim.** An aggregator mentions a multimodal "EmbeddingGemma 2"; no primary source was found — [digg](https://digg.com/ai/iubs9x5w) (unverified)

### Inferences
- Personal corpora are small (thousands of documents, tens of thousands of chunks). Brute-force cosine similarity over a Float32Array, or DuckDB/SQLite with a vector extension, is enough; a dedicated vector DB is unnecessary.
- With 768-dim (or Matryoshka-truncated 256-dim) vectors, 50k chunks is roughly 50–150 MB. That fits on a laptop but is tight on iOS.
- Hybrid lexical plus semantic search (SQLite FTS5 or DuckDB FTS combined with embeddings) is the robust pattern. Exact-match queries on personal data are common, such as a merchant name or an invoice number.
- The weak link in local RAG is the generator, not the retriever. A 300M embedder is competitive; a 2–4B local LLM answering over retrieved chunks is much weaker than a frontier cloud model (see section 3).

### Gaps
- No published benchmark comparing local browser RAG answer quality with cloud RAG on personal data. MTEB figures for EmbeddingGemma were not fetched this session.
- No sourced timing for embedding a whole mailbox or document set end-to-end in the browser.

## 3. In-browser LLM quality and speed for summarizing, extracting and categorizing; hybrid patterns

### Takeaway
There are two real tiers:
1. **Chrome's built-in Gemini Nano** (Prompt API stable on desktop in Chrome 148, plus Summarizer, Writer, Rewriter and Proofreader). It needs no download per site and supports JSON-schema-constrained output, but it is desktop-only with high hardware floors.
2. **Bring-your-own-model** via WebGPU (WebLLM, Transformers.js, LiteRT-LM.js, llama.cpp-WebGPU). This works across browsers but costs a large download and RAM.

Speeds on good laptops are 30–100+ tok/s decode for 1–4B models. Phones get 4–17 tok/s with only the smallest models. That is fine for short extraction and categorization, and weak for long reasoning. The OpenAI Privacy Filter (open-weight, runs in Transformers.js) makes "redact locally, then send to the cloud" a practical hybrid.

### Cited Findings
**Chrome built-in AI (Gemini Nano)**
- **Availability.**
  - The Prompt API is on the web in Chrome 148 (and in extensions since Chrome 138).
  - Prompt, Summarizer, Writer, Rewriter and Proofreader run on Windows 10/11, macOS 13+, Linux and Chromebook Plus.
  - **Chrome for Android and iOS are "not yet supported."**
  - Sampling parameters on the web are still an origin trial.
  - [Chrome docs: Prompt API](https://developer.chrome.com/docs/ai/prompt-api)
- **Hardware floor.**
  - ≥22 GB free disk on the profile volume; the model is removed if free space drops below 10 GB.
  - GPU with "strictly more than 4 GB" VRAM, or a CPU path needing 16 GB RAM and 4+ cores.
  - An unmetered network for the first download.
  - Audio input requires a GPU.
  - [Chrome docs: Prompt API](https://developer.chrome.com/docs/ai/prompt-api)
- **Capabilities.**
  - Input is text, image and audio; output is text only.
  - `responseConstraint` accepts a JSON Schema (and regex), which suits categorizing transactions or extracting fields.
  - The context window is exposed via `session.contextWindow` / `contextUsage`, but no token count is published.
  - Languages: en, ja, es, de, fr.
  - [Chrome docs: Prompt API](https://developer.chrome.com/docs/ai/prompt-api)
- **Translator and Language Detector on Android.** These reached Chrome for Android: Language Detector in 157 and Translator in 161, "subject to resource guardrails" — [Chrome docs: Prompt API](https://developer.chrome.com/docs/ai/prompt-api)

**Bring-your-own-model on WebGPU**
- **"Llamas on the Web" (arXiv 2605.20706, May 2026, UCSC + Microsoft Research).** This is the largest cross-device browser LLM study: 10 models on 16 GPUs from 8 vendors, phones included.
  - High tier: small models exceed 3k tok/s prefill and 100 tok/s decode; Gemma 4 drops to 65 tok/s prefill and 30 tok/s decode.
  - Low tier (iPhones and Adreno/Mali/PowerVR phones): only the four smallest models fit (lfm, bonsai, gemma3, qwen3), decoding at 4–17 tok/s.
  - iOS Safari tab memory is under 500 MB.
  - Firefox ran about 1 tok/s versus about 52 on Chrome (Llama q4_k_m, Apple M3).
  - Transformers.js on Safari "climbed to 10 GB until the tab was eventually killed."
  - WebLLM and Transformers.js use 49% and 41% more peak memory than LlamaWeb (llama.cpp WebGPU).
  - Native CUDA/Vulkan beat WebGPU by up to 10x in prefill and 2.5x in decode.
  - The paper does not measure output quality.
  - [arXiv 2605.20706](https://arxiv.org/html/2605.20706)
- **LiteRT-LM.js.**
  - Google's LiteRT-LM Web API is an "early preview", text-in/text-out on WebGPU, and supports Gemma 4 variants.
  - The MediaPipe LLM Inference web API is in maintenance mode, and Google recommends migrating to LiteRT-LM.
  - [LiteRT-LM Web API](https://developers.google.com/edge/litert-lm/js); [MediaPipe LLM Inference web guide](https://developers.google.com/edge/mediapipe/solutions/genai/llm_inference/web_js)
  - Google claims decode of "up to 76 tokens/sec" in the browser: Gemma 4 E2B, Chrome, MacBook Pro M4 Max — [Google Developers Blog: LiteRT-LM](https://developers.googleblog.com/en/blazing-fast-on-device-genai-with-litert-lm/)
- **Gemma 4 with Transformers.js.** A July 2026 tutorial covers running Gemma 4 in the browser with Transformers.js and WebGPU — [PyImageSearch](https://pyimagesearch.com/2026/07/27/running-gemma-4-in-the-browser-with-transformers-js-and-webgpu/)
- **Tool-calling reliability.** The Gemma Gem author (Gemma 4 2B in a Chrome extension via WebGPU) notes that multi-step tool chains are unreliable and the model "sometimes ignores its tools entirely" — [Show HN: Gemma Gem](https://hn.svelte.dev/item/47655367)

**Hybrid: redact locally, then use the cloud**
- **OpenAI Privacy Filter.** This is an open-weight (Apache 2.0) PII detection and redaction model.
  - It is a bidirectional token classifier that scans long text in one pass (one source says 128k context).
  - Reported F1 is 96% on PII-Masking-300k (corrected).
  - It has native Transformers.js support, with a WebGPU q4 example on the model card.
  - The model card calls it "a redaction and data minimization aid, not an anonymization, compliance, or safety guarantee". It may miss uncommon names, initials and domain-specific identifiers, and it is primarily English.
  - [OpenAI: Introducing Privacy Filter](https://openai.com/index/introducing-openai-privacy-filter/); [HF model card](https://huggingface.co/openai/privacy-filter); [VentureBeat](https://venturebeat.com/data/openai-launches-privacy-filter-an-open-source-on-device-data-sanitization-model-that-removes-personal-information-from-enterprise-datasets)
  - An in-browser demo runs the 772 MB model "with no backend, API calls, or telemetry" — [HN Showcase](https://hnshowcase.com/post/47920008/openai-privacy-filter-running-100-locally-in-the-browser-web)
- **Hybrid in a shipped tool.** LidLens.ai scrubs PII locally before anything touches the network, then sends work to a cloud LLM — [Medium](https://medium.com/@supul9229kalhara/i-built-a-privacy-first-ai-finance-dashboard-that-reads-my-bank-statements-so-i-dont-have-to-2441eb987833) (self-published)

### Inferences
- **Feature detection.** Use Gemini Nano when `LanguageModel.availability()` reports it is available (desktop Chrome or Edge, decent hardware). Fall back to a small WebGPU model (Qwen3 or Gemma 3 at 0.6–1.7B, roughly 300 MB–1 GB) only after explicit opt-in. Otherwise fall back to an opt-in cloud call with redacted text.
- **Phones.** Gemini Nano is absent on Android and iOS, and WebGPU models are slow and memory-capped there. Mobile tools should lean on deterministic parsing plus embeddings, not generative LLMs.
- **Good fits for small local models:** transaction categorization with a JSON schema and a fixed label set, short document summaries, field extraction from one statement, and email triage labels.
- **Poor fits:** multi-document reasoning, long agentic tool chains, and anything needing calculation accuracy. Calculation should be done in SQL (DuckDB), not by the LLM.
- **Consent-gated escalation** fits Singularity's existing BYO-key design (`x-anthropic-key`). Redact locally with Privacy Filter, show the user exactly what will be sent, and only then call Claude.

### Gaps
- No published numeric context window for Gemini Nano in Chrome 148.
- No independent benchmark of Gemini Nano's summarization or extraction quality against cloud models.
- No labelled Gemma 3n WebGPU tok/s figure. The LiteRT-LM overview table had lost its column headers.
- No source quantifying typical "average laptop" (integrated GPU, 8–16 GB) speeds separately from the paper's tier clusters.

## 4. Platform APIs that make it feel like an app (and iOS limits)

### Takeaway
On desktop Chromium a private file tool can feel native: OPFS, File System Access pickers, persistent storage, Storage Buckets and WebMCP in origin trial. Cross-browser, only OPFS and basic storage are dependable. Storage Buckets, File System Access pickers, Web Share Target and WebMCP are Chromium-only (WebMCP also needs an origin trial). On iOS you get OPFS (outside private mode), installed-PWA exemption from 7-day eviction, and push since 16.4, but no directory pickers, a sub-500 MB tab memory budget and a clunkier install flow in iOS 26.

### Cited Findings
- **WebMCP (`navigator.modelContext`). Chromium-only, origin trial.**
  - The Blink "Intent to Experiment" (May 2026) grants an origin trial from M149 to M156; a developer trial ran from M146.
  - Desktop shipping is estimated for M157.
  - It includes a declarative variant that only adds attributes to existing form elements.
  - TAG review was pending.
  - The thread flags indirect prompt injection risk and says agents should guard sensitive data.
  - [Blink-dev: Intent to Experiment: WebMCP](https://groups.google.com/a/chromium.org/g/blink-dev/c/gmYffo5WOE8)
- **Storage Buckets. Chromium-only.**
  - Shipped in Chrome 122+.
  - Gecko position is positive but not shipped; WebKit has "no signal".
  - Not supported in Safari or iOS through 27.2 per caniuse.
  - [Blink-dev: Intent to Ship: Storage Buckets](https://groups.google.com/a/chromium.org/g/blink-dev/c/wuJBA0CB7Ko); [caniuse: storageBuckets](https://caniuse.com/mdn-api_navigator_storagebuckets); [web-features explorer](https://web-platform-dx.github.io/web-features-explorer/features/storage-buckets)
- **File System Access API. Chromium-only for pickers.** Caniuse marks it as unofficial (UNOFF), supported in Chrome 105–155 — [caniuse: native-filesystem](https://caniuse.com/native-filesystem)
  - An Apple developer forum user reports File System Access, including `showDirectoryPicker()`, is not available on iOS Safari. This is a user report, not official — [Apple Developer Forums](https://developer.apple.com/forums/thread/801602)
- **Web Share Target.** Shipped in Chrome for Android. Safari ships Web Share Level 1 (`navigator.share`), not Share Target — [Blink-dev: Web Share intent](https://groups.google.com/a/chromium.org/g/blink-dev/c/fJ8n9kTbna4); [caniuse: web-share](https://caniuse.com/web-share)
- **Storage persistence and eviction.**
  - A full quota throws `QuotaExceededError`.
  - An origin is excluded from eviction if it has an active page or its storage is in persistent mode (`navigator.storage.persist()`).
  - [WebKit: Updates to Storage Policy](https://webkit.org/?p=14403); [MDN: Storage quotas and eviction criteria](https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
  - Installed Home Screen web apps on iOS get the same quota as in the browser.
  - Safari's 7-day no-interaction eviction does not apply to installed home-screen PWAs.
  - [WebKit: Updates to Storage Policy](https://webkit.org/?p=14403); [web.dev: Storage for the web](https://web.dev/articles/storage-for-the-web)
  - OPFS is unavailable in Safari Private Browsing; otherwise it has the same lifetime as IndexedDB — [WebKit Bugzilla 276998](https://bugs.webkit.org/show_bug.cgi?id=276998)
- **Large offline data case study.** The Kiwix PWA stores gigabytes of offline data in the browser — [web.dev: Kiwix case study](https://web.dev/case-studies/kiwix)
- **iOS install and push.**
  - iOS 26 made adding a PWA to the home screen take "at least five taps". This is a forum user's claim — [Apple Developer Forums](https://developer.apple.com/forums/thread/801602)
  - Web Push on iOS arrived in 16.4 — [MagicBell guide](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide) (secondary)

### Inferences
- **Desktop Chromium:** use the File System Access pickers with fallback to `<input type=file>` and drag-and-drop, which work everywhere. Call `navigator.storage.persist()` after the user imports data.
- **WebMCP** is a cheap, on-brand experiment. Exposing tools such as "categorize my transactions" or "search my documents" lets the user's own browser agent call local tools without data going to Singularity's server. It is Chromium origin-trial only, and the prompt-injection warning matters when the tools touch private data.
- **iOS** needs a "one file at a time, export your results" design. Nothing should depend on directory access or Storage Buckets.

### Gaps
- No primary source was retrieved this session for the File Handling API (`file_handlers` in the manifest) status. It is believed to be Chromium desktop-only, unverified.
- No primary source on Periodic Background Sync status, or iOS 26 Web Push quotas.
- Whether the WebMCP origin trial is live for Singularity's origin today was not checked on chromestatus.

## 5. Local-first sync and end-to-end encryption in the browser

### Takeaway
CRDT sync libraries are production-grade (Automerge 3, Yjs, Loro), but end-to-end encryption on top of them is still young: secsync is beta, Automerge's E2EE and access-control work is in progress, and Jazz builds it in. Passkey PRF now lets a browser derive an encryption key from a passkey on all major engines, with gaps (Safari cross-device QR flows, Windows Hello before Feb 2026). "The server only stores ciphertext" is buildable today with WebCrypto plus PRF, but it is not plug-and-play.

### Cited Findings
- **Automerge 3** cut memory use significantly. The team is working on access control and E2EE (Ink & Switch dispatch). Sources disagree on the release date (July vs autumn 2025) — [Ink & Switch Dispatch 012](https://inkandswitch.com/newsletter/dispatch-012); [automerge.org](https://automerge.org/)
- **Jazz.** A FOSDEM 2026 talk covered CRDTs with cryptographic permissions and E2EE in Jazz — [FOSDEM 2026 slides](https://fosdem.org/2026/events/attachments/87PQXJ-jazz-crdts-cryptographic-permissions-e2ee/slides/267232/crdts_e2e_35jmlrr.pdf)
- **E2EE relays.**
  - secsync relays end-to-end encrypted CRDT updates through a central service and is labelled beta.
  - Evolu is an E2EE sync engine.
  - CRDT merge and E2EE "are difficult to compose".
  - [Smashing Magazine: Architecture of Local-First Web Development (May 2026)](https://smashingmagazine.com/2026/05/architecture-local-first-web-development/); [youngju.dev 2026 CRDT engines overview](https://www.youngju.dev/blog/culture/2026-05-15-crdt-local-first-engines-2026-yjs-automerge-loro-replicache-liveblocks-deep-dive.en) (secondary)
- **Zero and Electric.** One 2026 developer's view is positive on Zero (Rocicorp's third sync engine) and harsh on Electric. This is a single opinion; Zero and Electric sync plaintext through a server-side Postgres, so they are not E2EE by design — [Choosing a Sync Engine for Local-First in 2026](https://johnny-sh.pages.dev/blog/choosing-a-sync-engine-in-2026)
- **Passkey PRF support.**
  - Chrome shipped the WebAuthn PRF extension — [Blink-dev: Intent to Ship: WebAuthn PRF](https://groups.google.com/a/chromium.org/g/blink-dev/c/iTNOgLwD2bI)
  - macOS 15 enables PRF via iCloud Keychain in Safari 18+, Chrome 132+ and Firefox 139.
  - iOS 18.4+ fixed earlier data-loss bugs.
  - Windows Hello returns PRF since the Feb 2026 update (Win 11 24H2/25H2), and Chrome 147 adds PRF-on-create on Windows.
  - [Corbado: Passkeys & PRF](https://www.corbado.com/blog/passkeys-prf-webauthn) (vendor blog)
- **PRF gaps.**
  - PRF failed in Safari's cross-device QR-code flow. This was reported on Safari 18.x; no fix was confirmed — [Apple Developer Forums 774112](https://developer.apple.com/forums/thread/774112)
  - Bitwarden shipped passkey login using PRF to unlock the vault in Chromium-browser extensions, with non-PRF passkeys still needing the master password — [Bitwarden press release, Nov 2025](https://www.businesswire.com/news/home/20251118890517/en/Bitwarden-Expands-Passkey-Login-to-Browser-Extensions-for-Secure-Passwordless-Authentication)

### Inferences
- A pragmatic design for Singularity, whose server is Hono + SQLite:
  1. Local DB in the browser.
  2. Each change becomes an Automerge or Yjs update, encrypted with AES-GCM via WebCrypto.
  3. The key is wrapped by a PRF-derived key from the user's passkey, or by a recovery phrase.
  4. The Hono server stores opaque blobs keyed by document ID.
- This keeps "your data never leaves your browser in readable form" true and stays simple to host. It mirrors the existing `x-client-id` binding pattern.
- A recovery phrase or exported key file is needed as a fallback for devices or browsers where PRF is missing.

### Gaps
- No primary-source current status for Yjs E2EE providers, Loro, or Jazz pricing and maturity in Dec 2026.
- No primary W3C or WebKit confirmation of PRF version numbers; the version data is from a vendor blog.

## 6. Shipped examples (2025–2026) and how they were received

### Takeaway
There are many in-browser private AI tools, but most are free utilities or hobby projects with modest traction. Show HN posts land in the dozens of points, not thousands. Personal-finance "privacy-first AI" tools are a crowded niche, and most run a local server rather than purely in the browser. No reliable evidence was found that people pay for browser-only private AI tools. Privacy is a differentiator, not by itself a business.

### Cited Findings
- **OfflaneAI (Show HN, 4 Dec 2026).**
  - 50 free browser tools, 18 using neural nets: background removal, transcription in 99 languages, vocal splitting, upscaling, video compression.
  - WebGPU with CPU fallback; no uploads, accounts, watermarks or size caps; models cached for offline use.
  - **35 points, 18 comments.**
  - Visible comments asked about saving the page for offline use and suggested an "AI NAS" appliance; none debated monetization.
  - [zeli.app mirror of the HN story](https://zeli.app/story/50766754.md); [wpnews summary](https://wpnews.pro/news/show-hn-ai-tools-that-run-in-browser-via-webgpu-with-no-uploads)
- **OpenAI Privacy Filter browser demo (Apr 2026).** It runs the 772 MB model fully in-browser with no backend or telemetry. It is a research demo — [HN Showcase](https://hnshowcase.com/post/47920008/openai-privacy-filter-running-100-locally-in-the-browser-web)
- **Finsight (HN Showcase).** A privacy-first credit-card and bank-statement analyzer that "runs 100% locally, no cloud, no login" and parses PDF, CSV and Excel in the browser. It describes personal finance as a "crowded" space with privacy as the main differentiator — [HN Showcase: Finsight](https://hnshowcase.com/post/47306144/finsight-a-privacy-first-ai-credit-card-and-bank-statement-a)
- **NumbyAI (Show HN).** Self-hosted; a local LLM categorizes bank CSV transactions into 13 categories — [HN: NumbyAI](https://news.ycombinator.com/item?id=47377333)
- **WiseCashAI.** Client-side AI processing for a free finance tracker — [dev.to](https://dev.to/allanninal/wisecashai-privacy-first-ai-powered-personal-finance-tracker-thats-completely-free-42n9) (self-published)
- **Finance Copilot and FinanzIQ.** Both run locally on the user's machine (SQLite with Ollama, and German payslips and statements respectively), not in-browser — [fin-copilot](https://github.com/Abhilash-3107/fin-copilot); [FinanzIQ](https://github.com/kalaiguna/FinanzIQ)
- **Other browser AI tools.**
  - Gemma Gem: an in-browser Gemma 4 extension.
  - In-browser coding agent: LiteRT-LM plus WebGPU plus a Wasm Linux sandbox; weak devices may freeze on model load.
  - NoAIBills: a free WebGPU AI on Product Hunt.
  - [Gemma Gem](https://hn.svelte.dev/item/47655367); [HN Showcase coding agent](https://hnshowcase.com/post/50630546/in-browser-coding-agent-and-model-via-litert-lm-and-webgpu); [Product Hunt: NoAIBills](https://www.producthunt.com/posts/noaibills)
- **Older precedent.** BrowserAI (Show HN, early 2025) and a WebLLM app (Oct 2025) — [HN: BrowserAI](https://news.ycombinator.com/item?id=42795375); [HN: WebLLM app](https://news.ycombinator.com/item?id=45520343)

### Inferences
- Singularity's edge would not be "private AI tools", which is already commoditized. It would be the polished, jaw-drop presentation plus share links, which none of these examples has.
- A shareable output fits the existing share model while the data stays local. Example: a "Year in spending" card rendered locally and shared as an image or aggregated link without the raw rows.
- The common pain in reception is first-load weight (290 MB–1 GB downloads, device freezes). Gemini Nano, when present, avoids that, and deterministic parsing gives instant value before any model downloads.

### Gaps
- No revenue or paid-usage data was found for any browser-only private AI tool in 2025–2026.
- No Product Hunt vote counts were retrieved.
- No evidence that email triage or photo organization tools running purely in the browser shipped with notable traction. Photo organization is dominated by native or self-hosted apps such as Immich (not researched this session).
- The 70% US privacy-concern statistic was given in the brief and not re-verified.
