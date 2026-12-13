# Turn everyday files into shareable artifacts

As of December 2026, the best non-camera, non-voice tools for Singularity take a file the person already has (lecture notes, a bank statement, a page of meeting notes, a confusing letter) and turn it into a **finished artifact that opens from a link**: a quiz, a spending map, a live deck, a deadline checklist. The ranked shortlist is: (1) **Study Packs**, quizzes and flashcards from any document, shared as challenge links; (2) **Money Lens**, bank statements turned into a spending map entirely in the browser; (3) **Live Deck**, notes turned into a WebGL presentation that can be rehearsed in Speaking Coach; (4) **Paperwork Decoder**, letters, bills and leases turned into plain language, deadlines and a reply; (5) **Tiny Tool Maker**, a prompt turned into a remixable mini app; and (6) an **Honest Job Kit**. The evidence for this direction is consistent. General assistants have absorbed text answers: Jasper fell to about **668K monthly visits**, Chegg's revenue fell **30–39%**, and ChatPDF sits at **about 2M visits** against NotebookLM's **77.7M**. The independent tools still growing do one of three things: they ship a formatted artifact (Gamma, **$100M ARR**), they own a data connection (Rocket Money, **$390M revenue**), or they own a high-volume search verb (remove.bg, **76.5M visits**). Singularity's existing parts, immutable share links, challenge leaderboards, in-browser compute and a jaw-drop renderer, already match the artifact pattern. Running everything in the browser is the second advantage: it makes the tool free to run and private by default. Privacy alone does not build an audience, though: a 50-tool private-AI suite drew only **35 points on Hacker News**. The one owner decision that most changes the plan is whether to fund a small Claude Haiku 5.5 quota for keyless visitors. At roughly **a third of a cent per quiz**, 10,000 quizzes would cost about $30. Much of the market evidence is third-party traffic estimates and self-reported revenue. Keyword volumes could not be obtained, and no tool here has been tested on real users or devices.

## Assistants absorbed answers, so the survivors ship artifacts, data or verbs

People overwhelmingly use AI to get a smart friend's help. In OpenAI's study of about 1.1M consumer conversations, **Practical Guidance (about 29%), Seeking Information (24%, up from 14%) and Writing (24%, down from 36%)** account for nearly 80% of ChatGPT use. Tutoring alone is **10.2% of all messages**. About two-thirds of writing requests edit text the user supplied rather than create new text ([NBER/OpenAI](https://cdn.openai.com/pdf/a253471f-8260-40c6-a2cc-aa93fe9f142e/economic-research-chatgpt-usage-paper.pdf)). Anthropic's June 2026 data sharpens the split by what a conversation produces. **Personal conversations mostly end in explanations (25%) and recommendations (22%), and only 6% in a document**. Work conversations produce documents and reports (20%) and email drafts (7%), and coursework produces documents (21%), explanations (20%) and educational materials (11%) ([Anthropic, June 2026](https://anthropic.com/research/economic-index-june-2026-report)). Two numbers in the same data are a warning. Consumer **data analysis is only 0.4%** of ChatGPT messages, so "chat with your spreadsheet" is a small consumer job even though the tech is impressive. **Self-expression and role-play together are about 2.4%** ([NBER/OpenAI](https://cdn.openai.com/pdf/a253471f-8260-40c6-a2cc-aa93fe9f142e/economic-research-chatgpt-usage-paper.pdf)).

General assistants have absorbed anything whose output is a text answer. **Writing-category traffic fell 11% in early 2025**, with Wordtune down 35%, Jasper 19% and Rytr 23%, while developer tools rose 75% ([VentureBeat on Similarweb](https://venturebeat.com/ai/similarwebs-new-ai-usage-report-reveals-5-surprising-findings-including-explosive-growth-in-coding-tools)). By October 2026 the 2022–23 copywriters had nearly vanished: **Jasper at 667.9K visits, Copy.ai at 488.2K, Rytr at 106.8K** ([Exploding Topics on Semrush](https://explodingtopics.com/blog/most-popular-ai-tools)). Sacra's explanation is simple: customers swapped $50-a-month plans for free or $20 ChatGPT ([Sacra](https://sacra.com/research/copy-ai-jasper-ai-writing-tools/)). **Chegg's Q2 2025 revenue fell 36%**, and the company blames AI Overviews and chatbots ([SEC 8-K](https://www.sec.gov/Archives/edgar/data/1364954/000136495425000112/a9901-pressreleasecheggtor.htm)). Chat-with-PDF wrappers stayed small: ChatPDF had **about 1.79M visits in November 2025, down 18% month on month** ([Semrush](https://zh.semrush.com/website/chatpdf.com/overview)). Health Q&A went the same way. OpenAI says **230M people a week** asked ChatGPT health questions at the launch of ChatGPT Health, which now reads US medical records and lab results ([OpenAI](https://openai.com/index/introducing-chatgpt-health/)). In-chat shopping checkout was reportedly retired around March 2026 ([CMSWire](https://www.cmswire.com/digital-marketing/after-openais-instant-checkout-demise-where-do-chatgpt-shoppers-actually-finish-buying/), secondary).

The survivors share a pattern, and it is the main filter for this report. Each owns something a chat window lacks:

| What the survivor owns | Examples | Why the assistant doesn't replace it |
|---|---|---|
| A finished artifact in a specific format | Gamma decks, Lovable apps, Photoroom images | The output is designed, hosted and shared, not just text to copy |
| A data connection | Rocket Money, Monarch and Cleo (bank links); Granola (meetings) | The assistant can't see the data |
| A search verb or a surface | remove.bg, QuillBot ("paraphrase"), Grammarly (every text box) | It sits where the job starts, with one input, one output, in seconds |
| A community channel | Wayground in classrooms, Turbo AI's paid student creators | Distribution, not the model |

The traffic data backs this. The single-purpose web tools with real scale in October 2026 were **remove.bg (76.5M), Grammarly (77.5M), Wayground/Quizizz (56.0M, up 110.5%), QuillBot (53.2M), ZeroGPT (41.9M), Gamma (21.8M) and Gauth (11.3M)** ([Exploding Topics](https://explodingtopics.com/blog/most-popular-ai-tools)). For a free web app, artifact plus share link is the pattern Singularity can copy. Owning a search verb is harder: Google's 2025 core updates hit thin programmatic pages hard ([QuickSEO](https://quickseo.ai/blog/programmatic-seo-stats-2026-is-pseo-still-viable-in-the-ai-search-era)), so each landing page in `apps/landing` must contain a working tool, not filler text.

## Five non-camera markets carry real money, and three of them suit a free app

The proven markets outside camera and voice are writing, app building, personal finance, presentations and studying. Health and shopping are larger in usage but are being absorbed. Job search, travel, meal planning and legal self-help have no credible revenue figures.

| Category | Strongest evidence | Direction | Fit for a free Singularity tool |
|---|---|---|---|
| Writing and editing | Grammarly reported **>$700M revenue, 40M daily users** ([BusinessWire](https://www.businesswire.com/news/home/20250529436291/en/Grammarly-Announces-%241-Billion-Growth-Financing-With-General-Catalyst)) | Generators collapsing; embedded editors survive | **Poor.** The winner owns the text box via an extension |
| App building | Lovable reported at **$400M ARR by Feb 2026**, figures conflict ([ARR Club](https://www.arr.club/lovable)); 33.3M visits | Large, but traffic swung ~40% in 2025 ([Analytics India Mag](https://analyticsindiamag.com/ai-features/lovable-is-dying-again)) | **Medium.** Crowded; fits remixable share links |
| Personal finance | **Rocket Money $390M (2025)**, **Cleo $254M** ([Sacra](https://sacra.com/c/cleo/)), Monarch ~$100M ARR est. ([Luminix](https://www.useluminix.com/reports/industry-analysis/competitive-landscape-personal-finance-and-budgeting-apps-2026)) | Growing | **Good for traffic, not revenue.** Revenue comes from bank links and cash advances |
| Presentations | **Gamma $100M ARR, ~50 staff, profitable** ([ARR Club](https://www.arr.club/gamma); [SaaStr](https://www.saastr.com/how-gamma-hit-100m-arr-with-a-team-of-50-grant-lees-4-lessons-at-saastr-ai-2026/)) | Growing via shared decks | **Good.** Artifact plus badge loop |
| Studying | Tutoring 10.2% of ChatGPT messages; **Wayground +110.5% to 56.0M**; Turbo AI 4–8M users (self-reported) ([Let's Data Science](https://letsdatascience.com/news/founders-scale-ai-study-app-to-13m-revenue-41e281e9)) | Money moving from Chegg to new tools | **Best.** Shareable, keyless for takers |
| Health records | **230–300M weekly** health askers ([Fierce Healthcare](https://fiercehealthcare.com/ai-and-machine-learning/openai-makes-health-chatgpt-widely-available-moving-deeper-consumer-health)) | Absorbed by ChatGPT Health | **Avoid** |
| Job search | Resume-builder market estimates of **$1.4B–$8.9B** that conflict and are unaudited ([Research and Markets](https://www.researchandmarkets.com/reports/6089781/resume-builder-market-report)) | Unknown | **Small bet.** Thin evidence |
| Travel planning | Mindtrip raised ~$19M in a "tough funding environment" ([Skift](https://skift.com/2024/09/17/mindtrip-raises-12-million-in-tough-funding-environment-for-ai-trip-planners/)); not in top-80 traffic | Stalled | **Avoid** |

Three features of the money side shape the strategy. First, **only 4.5% of eligible US consumers paid for ChatGPT, Gemini or Claude in August 2026, and the median payer spends about $25 a month** ([a16z](https://a16z.com/100-gen-ai-apps-7/)). A free tool therefore competes on friction and sharing, not price. Second, the free giants make little money per visit, while **29 of the top 50 AI vendors by consumer spend appear on neither traffic list** (same source). Singularity should pick tools for reach and let prosumer revenue come later, if ever. Third, timing matters. **Tax conversations on Claude spike about 8x on April 14**, recipe requests run 2.3x the average at 6 p.m., and job applications drop at weekends ([Anthropic, June 2026](https://anthropic.com/research/economic-index-june-2026-report)). Seasonal landing pages, such as "study for finals" in May and December and "year in spending" in January, can ride those peaks.

The complaints point to where a free entrant wins. The recurring grievances against paid single-purpose AI tools are pay-first models and "subscription traps" ([Oreate on Reddit](https://discover.oreateai.com/discover/why-reddit-is-raising-red-flags-over-globalworkai-subscriptions)), automation that harms the user, and overclaiming. **Automated job applications yielded 20 interviews from 5,000 submissions** in one reported case ([CBS](https://www.cbsnews.com/news/ai-job-applications-mass-apply-autofill-job-search/)). The FTC barred DoNotPay from claiming lawyer-level performance without evidence ([FTC](https://www.ftc.gov/node/87474)). Privacy worry is high: **70% of US consumers worry about data privacy, up from 60%** ([Deloitte](https://www.deloitte.com/us/en/insights/industry/telecommunications/connectivity-mobile-trends-survey.html)). But the in-browser private tools of 2026 got modest attention. OfflaneAI's 50 free WebGPU tools drew **35 points and 18 comments** on Hacker News ([zeli mirror](https://zeli.app/story/50766754.md)). Finsight, a local bank-statement analyzer, calls personal finance "crowded", with privacy its main differentiator ([HN Showcase](https://hnshowcase.com/post/47306144/finsight-a-privacy-first-ai-credit-card-and-bank-statement-a)). The lesson for Singularity: privacy is a reason to trust the tool, not a reason to visit it. The jaw-drop and the shared artifact have to bring people in.

## The browser can now hold a person's files, within hard memory limits

The parsing layer is mature and runs entirely client-side:

| Format | Library | Limit that matters |
|---|---|---|
| PDF | pdf.js (already lazy-loaded in `apps/web/src/coach/pdf.ts`) | Text extraction misses scanned pages ([fin-copilot](https://github.com/Abhilash-3107/fin-copilot)) |
| Scans | OCR models such as LightOnOCR and GLM-OCR in Transformers.js ([releases](https://github.com/huggingface/transformers.js/releases)) | Model download |
| DOCX | mammoth.js, returns HTML in the browser ([README](https://raw.githubusercontent.com/mwilliamson/mammoth.js/master/README.md)) | — |
| XLSX and CSV | SheetJS | V8's **~536M-character string cap**; docs advise Web Workers and dense mode for large sheets ([SheetJS](https://git.sheetjs.com/sheetjs/docs.sheetjs.com/raw/branch/master/docz/docs/09-miscellany/02-errors.md)) |
| Analytics | DuckDB-Wasm | **4 GB Wasm memory cap**; stream results rather than materialize them ([DuckDB](https://duckdb.org/docs/current/clients/wasm/troubleshoot)) |

Since September 2026, DuckDB-Wasm can persist a real `.duckdb` file on OPFS that survives restarts. It has three caveats: the npm `latest` build never writes to it (pin 1.32.0), only one handle can be open at a time, and the browser "may evict OPFS data… so keep a durable source of truth elsewhere" ([DuckDB blog](https://duckdb.org/2026/09/18/opfs-wasm)). Phones set the real budget. **iOS Safari tabs get under 500 MB** ([arXiv 2605.20706](https://arxiv.org/html/2605.20706)), so a phone flow should take one document or statement at a time.

Local models are good at short, structured jobs and weak at long reasoning. **Chrome's built-in Gemini Nano** (Prompt API stable in Chrome 148) accepts a JSON Schema through `responseConstraint`. That suits labelling transactions or extracting fields at no cost and with no download per site. Its limits are strict: **desktop only, more than 4 GB of VRAM or 16 GB of RAM, 22 GB of free disk, and five languages**. Chrome for Android and iOS are "not yet supported" ([Chrome docs](https://developer.chrome.com/docs/ai/prompt-api)). The Summarizer API has been stable since Chrome 138, while Writer and Rewriter are still developer trials ([Chrome built-in APIs](https://developer.chrome.com/docs/ai/built-in-apis)). Bring-your-own models on WebGPU work across browsers, but a cross-device study found high-end hardware decoding small models at **100+ tokens/s**, phones at **4–17 tokens/s**, and Firefox at about 1 token/s against Chrome's 52 on the same Mac ([arXiv 2605.20706](https://arxiv.org/html/2605.20706)). Retrieval is the easy half of local search. **EmbeddingGemma-300M** has an official ONNX build for Transformers.js ([Hugging Face](https://huggingface.co/blog/embeddinggemma)), and a working demo does fully in-browser semantic search ([glaforge](https://github.com/glaforge/embedding-gemma-semantic-search)). The generator is the weak half. A small local model answering over retrieved chunks falls well short of a frontier model. No study compares local and cloud answer quality on personal data.

The bridge between the two tiers is local redaction. **OpenAI's open-weight Privacy Filter** (Apache 2.0) runs in Transformers.js on WebGPU, reports 96% F1 on a PII benchmark, and can strip names, numbers and addresses before anything reaches Claude ([OpenAI](https://openai.com/index/introducing-openai-privacy-filter/); [model card](https://huggingface.co/openai/privacy-filter)). It has two costs. It is a **772 MB download** ([HN Showcase](https://hnshowcase.com/post/47920008/openai-privacy-filter-running-100-locally-in-the-browser-web)), and its own card calls it "a redaction and data minimization aid, not an anonymization… guarantee", mainly for English. The honest UI shows the user exactly what will be sent, and sends it only when the user presses the button.

On the cloud side, Claude makes generating artifacts nearly free and reliable ([Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing)):

| Model or feature | Price | Note |
|---|---|---|
| **Haiku 5.5** | **$0.10 / $0.50 per million tokens** | Prompts up to 100k tokens |
| Sonnet 5.5 | $2 / $10 | |
| Opus 5.5 | $4 / $20 | Cache hits at 0.05x |
| 1M-token context | Standard price | All 4.6+ models except Haiku 5.5 |
| Web search | $10 per 1,000 searches | Fetch free beyond tokens |
| Code execution | 1,550 free container-hours a month | Free when web search or fetch is in the request |

PDF input up to 600 pages and page-level citations are GA ([PDF support](https://platform.claude.com/docs/en/build-with-claude/pdf-support.md); [Citations](https://platform.claude.com/docs/en/build-with-claude/citations.md)). Code execution returns real `.docx`, `.pptx` and `.xlsx` files ([Code execution](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool.md)). Extraction is good, not perfect: the **best key-field accuracy on real invoices is about 91%** ([digyai](https://digyai.com/insights/ai-document-processing/), secondary). Every extracted number should therefore be shown to the user for checking, and totals reconciled in code. Two Claude features are off limits for personal documents: message threads and Managed Agents are **not eligible for zero data retention** ([Message threads](https://platform.claude.com/docs/en/build-with-claude/message-threads.md)). Document tools should use plain Messages calls.

The architectural consequence is a **"creator pays once, viewers pay nothing"** model. Today `OWNER_TOKEN` means a visitor without a key gets only in-browser compute. For document tools that means Gemini Nano on capable desktop Chrome, or a WebGPU model after an explicit download. Phones get nothing generative. A shared artifact sidesteps the problem. Whoever makes a quiz or a deck spends one generation, and everyone who opens the link only renders stored data, exactly as rituals work now. The remaining gap is the first creator on a phone without a key. At Haiku 5.5 prices, a per-browser quota of a few generations a day (keyed on `x-client-id`, with a rate limit, since that id is easy to spoof) would cost the owner **about $30 per 10,000 study packs** (my estimate below). That relaxes a standing design call, so it is the owner's decision. Without it, every tool below still works keyless on capable desktops and for every viewer.

## Six tools ranked for reach, survival and fit

The ranking weighs four things:
- the size of the demand evidence;
- whether the tool survives general assistants (artifact, data or verb);
- fit with Singularity's three principles (jaw-drop, one capability per node, keyless links);
- cost, risk and effort as penalties.

Each tool follows the coach pattern in AGENTS.md: a graph of pure-data nodes plus a screen. The new nodes are reusable across tools: `doc.read` (pdf.js, mammoth, SheetJS, OCR), `ai.extract` (schema-constrained output using the fallback ladder: Gemini Nano, then a WebGPU model, then Claude), `privacy.redact` (Privacy Filter) and `data.query` (DuckDB-Wasm). Effort figures are my rough estimates for one developer who knows the codebase. Cost figures are my arithmetic from the Claude price list unless cited.

| # | Tool | Market evidence | Survives assistants because | Keyless reach | Cost per use (est.) | Effort | Evidence quality |
|---|---|---|---|---|---|---|---|
| 1 | Study Packs | Strong | Shared artifact + classroom loop | Takers always; creators on Nano desktops | ~$0.003 Haiku; $0 Nano | 2–3 wk | Medium-strong |
| 2 | Money Lens | Strong revenue, weak for this format | Data stays local; share card | Parsing and charts everywhere; labels on Nano | $0 local; <$0.01 Haiku | 3–4 wk | Medium |
| 3 | Live Deck | Strong (Gamma) | Designed, hosted artifact | Viewers always | ~$0.10–0.30 | 3–4 wk | Medium |
| 4 | Paperwork Decoder | Medium, indirect | Artifacts (dates, replies), privacy | Short docs on Nano | $0.002–0.10; $1.60 for 300 pages | ~2 wk | Low-medium |
| 5 | Tiny Tool Maker | Huge but crowded | Remixable hosted output | Viewers always | ~$0.10–1 | 2–3 wk | Medium |
| 6 | Honest Job Kit | Thin | File output + Speaking Coach mock interview | Needs key or quota | ~$0.05 | 1–2 wk | Low |

### 1. Study Packs: drop in notes, get a quiz your whole class can take from a link

**What the user does and gets.** A student or teacher drops in a PDF chapter, slides, a DOCX or pasted notes, or photographs a worksheet (the camera as an optional input). Within seconds the material is turned into flashcards, a multiple-choice practice test and a short explainer per topic. Every question links back to the page it came from. A "challenge" link lets classmates take the same quiz with no account and puts them on a leaderboard. This reuses Rep Coach's `/c/<slug>` challenge mechanics. Spaced-repetition history lives per browser, like coach history today.

**Market size and demand.** This is the strongest non-camera fit. Tutoring is **10.2% of all ChatGPT messages** ([NBER/OpenAI](https://cdn.openai.com/pdf/a253471f-8260-40c6-a2cc-aa93fe9f142e/economic-research-chatgpt-usage-paper.pdf)), and educational materials are 11% of Claude coursework outputs ([Anthropic, June 2026](https://anthropic.com/research/economic-index-june-2026-report)). The fastest-growing single-purpose tool in the October 2026 traffic data is a quiz tool: **Wayground (formerly Quizizz) rose 110.5% to 56.0M visits** ([Exploding Topics](https://explodingtopics.com/blog/most-popular-ai-tools)). Turbo AI built a reported 4–8M-user study app on lecture-to-notes-and-quiz with a ten-person team, though its figures are self-reported and inconsistent ([TechBuzz](https://www.techbuzz.ai/articles/college-dropouts-turn-turbo-ai-into-5m-user-sensation)). Gauth reached 11.3M visits. Answer-lookup homework help is collapsing (Chegg), while tools that make practice material keep growing.

**Competitors, and why Singularity could win.** The competitors are Wayground, Quizlet, Kahoot, Turbo AI and Knowt. The biggest is **NotebookLM ("Gemini Notebook", 77.7M visits)**, which is free but needs a Google account and an upload ([Exploding Topics](https://explodingtopics.com/blog/most-popular-ai-tools)). Singularity can win on three things together:
- **No signup for anyone.** Takers need nothing; creators need nothing on capable desktops.
- **Material that never leaves the device** when Nano is available.
- **A first ten seconds that looks like nothing else.** The PDF breaks apart into cards in the WebGL scene and reassembles as a game board.

The challenge link with a leaderboard is Gamma's growth loop applied to studying: every shared quiz advertises the tool, and Gamma credits word of mouth with more than half its new subscribers ([GTM Newsletter](https://thegtmnewsletter.substack.com/p/how-gamma-grew-to-100m-arr-and-a)). The risk is distribution. Turbo grew by paying more than 500 student creators ([The AI Marketers](https://www.theaimarketers.ai/turboaicreators/)), and Wayground grew through teachers. A free tool still has to reach classrooms.

**Tech and cost.** Text extraction runs on the existing pdf.js path, with OCR for scans. Generation uses `ai.extract` with a quiz schema. On Gemini Nano it is free, but only on desktop Chrome and only in five languages. Otherwise it uses Haiku 5.5. A 20-page chapter is about 17k input tokens and 3k output, **about $0.003 per pack on Haiku**, roughly $0.06 on Sonnet 5.5. Taking a quiz costs nothing, because the questions are stored data. Explanations can be read aloud by the earlier report's on-device TTS layer.

**Privacy, safety and regulation.** **64% of US teens use AI chatbots** ([Pew](https://www.pewresearch.org/short-reads/2026/03/12/key-findings-about-how-americans-view-artificial-intelligence/)), so minors will arrive. Leaderboards should take nicknames only, collect no emails, and store no uploaded source material server-side, only the generated questions. The amended COPPA rule, FERPA duties for teachers and the EU AI Act's Article 50 transparency duties were not researched; check them before marketing to schools. Position the tool as practice from your own material, never as "solve my homework", to stay clear of the academic-integrity fight around detectors and humanizers.

**Effort.** Two to three weeks. The challenge links, leaderboard, history and pdf.js already exist.

### 2. Money Lens: a year of spending, mapped privately in your browser

**What the user does and gets.** The user drags in bank and card exports (CSV, XLSX, or text-based PDF statements). Within seconds every transaction is shown in a live WebGL "river" grouped by category, with recurring subscriptions flagged and month-over-month changes highlighted. For each subscription the tool links to how to cancel it. A banner says "nothing has left this device", and turning off Wi-Fi proves it. The shareable output is a "year in spending" card that carries only aggregates, never rows. The data persists locally, with a one-click export file as the source of truth.

**Market size and demand.** This is the biggest-revenue non-camera category a web app can serve. **Rocket Money's revenue grew from $297M to $390M in 2025** ([Luminix](https://www.useluminix.com/reports/industry-analysis/competitive-landscape-personal-finance-and-budgeting-apps-2026), relaying the 10-K). **Cleo made $254M in 2025, up 87%** ([Sacra](https://sacra.com/c/cleo/)), and Monarch is estimated at about $100M ARR (Luminix). The weakness is that this revenue comes from bank-account aggregation and, for Cleo, cash-advance fees ([Sacra](https://sacra.com/c/cleo/)). A statement-upload tool captures the traffic side, not that revenue. No source measured demand specifically for statement-upload analyzers.

**Competitors, and why Singularity could win.** Rocket Money, Monarch and Cleo require handing over bank credentials. Hobby privacy tools exist (Finsight, NumbyAI, WiseCashAI), but most run a local server or look like dashboards, and Finsight itself calls the space crowded ([HN Showcase](https://hnshowcase.com/post/47306144/finsight-a-privacy-first-ai-credit-card-and-bank-statement-a)). Singularity's edge is the combination nobody shows: **zero credentials, zero upload, and a visual that makes people screenshot it**. It wins traffic, not a budgeting habit. Daily budgeting needs a bank sync that this design deliberately avoids.

**Tech and cost.** SheetJS and pdf.js run in a Web Worker and feed DuckDB-Wasm on OPFS (pinned to 1.32.0). Arithmetic happens in SQL, never in the LLM. Merchant names are labelled by Gemini Nano with a fixed category schema where available. Otherwise the user can opt in to Haiku after `privacy.redact` strips account numbers and names. Labelling 1,000 transactions costs **under one cent on Haiku**. Subscription detection is deterministic: the same merchant at a regular interval. The hidden cost is bank-format variety, since every bank's CSV differs. Budget for a column-mapping step that the LLM proposes and the user confirms.

**Privacy, safety and regulation.** Keep three properties, mirroring the voice-consent guardrail: no bank credentials ever, no transaction rows on the server, and share cards built from aggregates only. Call `navigator.storage.persist()` after import, and prompt for an export, because OPFS can be evicted ([DuckDB blog](https://duckdb.org/2026/09/18/opfs-wasm)). Cross-device sync, if built, should be end-to-end encrypted with a passkey-PRF-derived key, now available in all major engines with gaps ([Corbado](https://www.corbado.com/blog/passkeys-prf-webauthn), vendor blog). Financial-advice and consumer-finance rules were not researched. The tool should describe spending, never recommend products or investments. Cancellation must stay a link the user clicks: agents that act on accounts face **71.7–100% prompt-injection success** without defences ([AgentBreaker](https://doi.org/10.1145/3832165)).

**Effort.** Three to four weeks, most of it parsers and the visual.

### 3. Live Deck: notes become a cinematic presentation you can rehearse

**What the user does and gets.** The user pastes rough notes or drops a document. A deck builds itself live in the WebGL scene, with slides that take the `--aura` accent, text set in Bricolage, and depth and particle transitions instead of templates. The result is a share link that presents full-screen in any browser and exports to PPTX or PDF. A "Rehearse" button sends the deck to Speaking Coach, which already loads PDFs, so the user can practise against their own slides. That is the earlier report's Screen Coach idea, now with a real reason to exist.

**Market size and demand.** **Gamma crossed $100M ARR with about 50 staff** and 21.8M monthly visits ([ARR Club](https://www.arr.club/gamma); [Exploding Topics](https://explodingtopics.com/blog/most-popular-ai-tools)). Beautiful.ai is also on a16z's spend list ([a16z](https://a16z.com/100-gen-ai-apps-7/)), and documents and reports are the second most common Claude artifact ([Anthropic, June 2026](https://anthropic.com/research/economic-index-june-2026-report)). Gamma's growth recipe is unusually well documented: obsess over the first 30 seconds, and put a "Made with Gamma" badge on every shared free deck ([GTM Newsletter](https://thegtmnewsletter.substack.com/p/how-gamma-grew-to-100m-arr-and-a)). The cautionary side: SlidesAI had only 239.4K visits against Gamma's 21.8M ([Exploding Topics](https://explodingtopics.com/blog/most-popular-ai-tools)), so a me-too deck generator gets nothing.

**Competitors, and why Singularity could win (or not).** The competitors are Gamma, Canva (867M visits), Beautiful.ai and the assistants themselves. Opus 5.5 already turns an Excel model into an executive deck ([Anthropic](https://www.anthropic.com/news/claude-opus-5-5)). Singularity can only win on the medium: a deck that is a live web scene rather than a document, plus built-in rehearsal coaching that none of them has. This is the tool that most literally "pushes the web to the limit". It is also the most head-on competition in the shortlist, so it ranks third.

**Tech and cost.** Sonnet 5.5 writes a structured slide outline and layout (about **$0.10 for 12 slides**). Optional generated images go through the existing fal provider (Nano Banana at about **$0.034 each**, [StackSpend](https://www.stackspend.app/blog/model-selection/image-generation-models-october-2026)), and PPTX export uses the `pptx` Skill. Viewing is keyless.

**Privacy, safety and regulation.** Hosting user-made content needs a report-abuse path. Whether generated images carry watermarks or C2PA metadata was not researched.

**Effort.** Three to four weeks.

### 4. Paperwork Decoder: the letter you dread, turned into dates, steps and a reply

**What the user does and gets.** The user drops in a lease, an insurance letter, a utility bill, a council or tax notice, or terms of service. They get a plain-language summary, the amounts and deadlines pulled out as a checklist they can add to a calendar (`.ics`), the clauses that matter highlighted on the original page, and a draft reply they can edit and download. Questions are answered with page citations.

**Market size and demand.** The evidence is real but indirect. Practical guidance and explanation are the largest personal uses. Tax conversations spike **8x on April 14** ([Anthropic, June 2026](https://anthropic.com/research/economic-index-june-2026-report)). Document work is 20% of work conversations on Claude. No revenue or traffic figures were found for consumer paperwork or legal self-help tools.

**Competitors, and why Singularity could win.** This is where the "chat with PDF" warning bites hardest. ChatPDF is small and shrinking, and NotebookLM and the assistants do it free. Singularity wins only if it ships what a chat window doesn't:
- deadline artifacts (calendar files, a checklist);
- a reply document;
- page-highlighted evidence;
- **private by default**: short documents run on Gemini Nano, and longer ones go to Claude only after local redaction.

**Tech and cost.** Short letters on Nano cost $0. A 10-page document on Haiku costs **well under a cent**. Opus with citations is about $0.05–0.10, and a 300-page contract costs about **$1.60 on Opus for the first read and about $0.08 for each later question against the cached copy** (estimate in the research notes). Claude's citations cannot be combined with structured outputs ([Citations](https://platform.claude.com/docs/en/build-with-claude/citations.md)), so use two calls.

**Privacy, safety and regulation.** Never call it a lawyer or an accountant. The DoNotPay order is the precedent ([FTC](https://www.ftc.gov/node/87474)). Keep medical documents out of scope, since ChatGPT Health covers them and the regulatory load is higher. Use no message threads (not ZDR-eligible) and retain nothing server-side.

**Effort.** About two weeks. It shares `doc.read`, `ai.extract` and `privacy.redact` with tools 1 and 2, so it is cheap once those exist.

### 5. Tiny Tool Maker: describe a small tool, get a remixable link

**What the user does and gets.** The user types "a chore chart for three kids with stickers" or "a split-the-bill calculator for our trip", and a working single-page tool appears in seconds. It is stored as an immutable row, like a ritual, and shared as a link that anyone can open or remix (recording `parent_slug`). Generated tools can call Singularity's own nodes, including the camera ones. That merges this idea with the earlier report's "say it, wire it" ritual composer.

**Market size and demand.** This is the largest market on the list: Lovable reported $400M ARR by February 2026, and Replit, Base44 and Cursor are all in a16z's top 50 ([ARR Club](https://www.arr.club/lovable); [a16z](https://a16z.com/100-gen-ai-apps-7/)). Building tools over-index among the heaviest spenders (a16z), and app building uses more than 3x the tokens of a median Claude conversation ([Anthropic, June 2026](https://anthropic.com/research/economic-index-june-2026-report)).

**Competitors, and why Singularity could win (or not).** It is crowded, volatile (Lovable lost about 40% of its traffic in mid-2025 before recovering) and directly exposed to the assistants' own artifact features. Singularity's only real angle is tiny, instant, account-free and remixable tools that can use the camera and nodes no other builder has. That is a fit for the extensibility principle more than a market bet.

**Tech and cost.** Opus or Sonnet 5.5 at about **$0.10–1 per tool** (estimate in the research notes), with Opus 5.5's coding strength behind it ([Anthropic](https://www.anthropic.com/news/claude-opus-5-5)).

**Privacy, safety and regulation.** This tool carries the highest abuse risk on the list. Hosting arbitrary generated HTML invites phishing pages and credential forms. Serve the tools from a separate sandbox origin with a strict content security policy, block forms that post off-site, and add abuse reporting.

**Effort.** Two to three weeks, most of it the sandbox and moderation.

### 6. Honest Job Kit: one application done well, then practised out loud

**What the user does and gets.** The user pastes a job ad and drops in their CV. They get a tailored CV and cover letter as DOCX files, with every change shown as a diff they approve. The kit also produces a list of likely interview questions that opens straight into Speaking Coach for a mock interview. It never auto-applies.

**Market size and demand.** The evidence is thin. Market sizes conflict by 6x and are unaudited ([Research and Markets](https://www.researchandmarkets.com/reports/6089781/resume-builder-market-report)). Job applications are a recognisable Claude cluster ([Anthropic, June 2026](https://anthropic.com/research/economic-index-june-2026-report)), and employers call auto-apply tools "snake oil" ([Inquirer](https://www.inquirer.com/business/ai-resum-jobs-applications-employers-artificial-intelligence-hiring-20260301.html)). No traffic data was found for Teal, Kickresume or Jobright.

**Competitors, and why Singularity could win.** Its edge is honesty and the link to Speaking Coach, not the model.

**Tech and cost.** Sonnet 5.5 at about **$0.05**, plus the `docx` Skill.

**Privacy, safety and regulation.** CVs are dense with personal data. Redact before the cloud call where possible, and store nothing.

**Effort.** One to two weeks once the Paperwork Decoder exists. It ranks last because the evidence is weakest and the camera-era Speaking Coach carries much of its value.

## Keep the plumbing from the camera report, and avoid answer-only and agent-acts tools

**Earlier ideas that still make sense.** The four-tier fallback ladder (built-in AI, then WebGPU, then the 3080, then cloud on the visitor's key) is now even more central, because every tool above depends on it. Each node should keep a `backend` param and an on-screen badge saying where the work ran. The **on-device voice layer** stays worth building as plumbing: it lets Study Packs read explanations aloud and makes the tools accessible. The **ritual composer and WebMCP** live on inside the Tiny Tool Maker. WebMCP could also expose "make a quiz from this document" or "categorise my transactions" to browser agents. It is a Chromium origin trial with an explicit prompt-injection warning ([Blink-dev](https://groups.google.com/a/chromium.org/g/blink-dev/c/gmYffo5WOE8)). **Screen Coach** becomes Live Deck's rehearsal mode. **Passkey-PRF encrypted sync** becomes necessary infrastructure for Money Lens and Study Pack history.

**Earlier ideas to demote.** "Ask the camera" remains a strong demo, but the job (practical guidance about a thing) is exactly what Google Lens and the assistants own. It is better used as a camera input to Study Packs and Paperwork Decoder (snap a worksheet, snap a letter). The music coach, conversation partner, snap-to-3D and portrait puppet serve the small markets the owner flagged. The kitchen lens has real dinner-time demand but no proven paying market. Park all five.

**Categories to avoid outright:**
- **AI detectors and "humanizers."** ZeroGPT (41.9M) and GPTZero (+82%) are large, but they are driven by students evading detection, accuracy is contested, and a reviewer called the space "crowded" ([HN Showcase](https://hnshowcase.com/post/50215330/free-unlimited-private-ai-text-detector)).
- **Generic writing generators and paraphrasers.** They are absorbed, or need a browser extension to compete.
- **Generic chat-with-PDF.**
- **Health-record and lab explainers.** These are absorbed by ChatGPT Health and carry regulatory weight.
- **Trip planners.** Funding is weak and they don't appear in the traffic lists.
- **In-chat shopping checkout.** It was retired.
- **"Robot lawyer" positioning.** The FTC order against DoNotPay is the precedent.
- **Auto-apply job bots.**
- **Agents that pay, book or cancel unattended.** Anthropic's own docs warn that a purchase is "an ordinary left_click" that no tool-level gate can catch ([Claude docs](https://platform.claude.com/docs/en/agents-and-tools/tool-use/browser-use-sdk)).
- **Background removal as a standalone tool.** "remove.bg, PhotoRoom, and dozens of free clones already do this exact thing" ([HN Showcase](https://hnshowcase.com/post/49621194/free-ai-image-tools-no-signup)).

Scheduled "watcher" agents (price drops, renewal dates) are cheap at **$0.08 per session-hour** ([Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing)). No demand data supports them yet, so treat them as a later experiment.

**Thin or unverified evidence to keep in view.** The weak points are:
- **No keyword volumes** for any of these jobs, so the SEO assumptions are untested.
- **Self-reported or conflicting revenue figures:** Lovable, Replit, Turbo AI and Monarch.
- **No demand data specific to statement-upload, paperwork, meal-planning or job tools.**
- **No benchmarks of Gemini Nano's** extraction or quiz quality.
- **Uncertain mobile behaviour.** Nothing above has been measured on a mid-range phone, where Nano is absent and WebGPU models are slow.

## Conclusion

The camera tools made Singularity impressive. The file tools can make it useful at scale, and the reason is structural, not cosmetic. General assistants win whenever the output is an answer. They lose when the output is a designed thing that lives at a link and that other people open, because a chat transcript is not a quiz a class can take or a deck a room can watch. Singularity already has what most AI startups have to build: immutable share links, remix lineage, challenge leaderboards, a renderer that makes people stop scrolling, and compute that runs free on the visitor's machine. The new tools mostly point those parts at a new input, the person's own files. One reframing matters for privacy. Running locally does not win visitors by itself, but it lets Singularity do something the funded competitors structurally can't: offer finance and paperwork tools that never ask for a bank password or keep a document.

The practical next step is narrower than the list. Build the shared document layer (`doc.read`, `ai.extract`, `privacy.redact`) once, ship Study Packs on it first because its viewers are keyless by construction, and settle two open questions before building more. First, will the owner fund a small Haiku quota so phone creators are not locked out? The cost is tens of dollars per ten thousand uses, but it relaxes a standing guardrail. Second, how well does Gemini Nano write quiz questions and label transactions on real hardware? A day of measurement on a typical laptop and a mid-range phone would settle whether "free and private" holds for most visitors or only for those with strong desktops.
