# What current AI models can reliably do beyond camera and voice (December 2026): a capability map

Research date: 2026-12-14. Budget was about 17 tool calls, so the strongest sources are Anthropic's own pages: the pricing page, the browser and computer SDK docs, and the Opus 5.5 launch post. Most non-Anthropic figures come from aggregators that contradict each other on model names, benchmark versions and prices. Each one is marked below, and anything that could not be confirmed is listed under Gaps.

## 1. Agents that act: computer use and browser use, filling forms for a user, and hosted or scheduled agents

### Takeaway
Computer and browser use are now strong on benchmarks: about 81–86% on OSWorld-style suites for frontier Claude models, with partial credit. Strict long-horizon completion is still much lower, and prompt injection remains unsolved. Anthropic's own docs say a purchase or a sent message is "an ordinary left_click", which no tool-level gate can detect. A public website can run an agent that researches, compares and pre-fills forms. It should not let that agent commit payments, bookings or cancellations without the user approving each step. Hosted sandboxes (Claude Managed Agents) and cron-scheduled agents are available now and cheap: $0.08 per session-hour plus tokens.

### Cited Findings
**Claude toolsets (the primary option for this project)**
- `browser_toolset_20260801` and `computer_toolset_20260801` are **beta** on the Claude API, Bedrock, Google Cloud and Foundry. Supported models include `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`, the Fable and Mythos 5.x models, and `claude-opus-4-8` — [Claude docs: Browser and computer use with the SDK toolsets](https://platform.claude.com/docs/en/agents-and-tools/tool-use/browser-use-sdk). (A third-party summary calls them "generally available and require no beta value"; the docs metadata says beta — [search summary of note.com / explainx](https://explainx.ai/blog/claude-platform-computer-use-browser-skills-files-api-ga-august-2026). Trust the docs.)
- Browser toolset members include navigate, screenshot, zoom, type, key, form_input, read_page, find, get_page_text and wait. `javascript_exec` and `file_upload` are off by default, and enabling either requires a `confirm` callback. The SDK runs a URL policy, a file policy and `confirm` before each call — [Claude docs](https://platform.claude.com/docs/en/agents-and-tools/tool-use/browser-use-sdk)
- The docs give this key safety limitation verbatim: "Purchases, sent messages, and accepted terms go through ordinary members such as `left_click` and `type`, so `confirm` can't pick them out by name. To have a person approve them, ask about those members too." Also: "The browser profile must not be signed in to any account whose data or actions you wouldn't hand to Claude." And: "Treat everything a page returns as untrusted." — [Claude docs](https://platform.claude.com/docs/en/agents-and-tools/tool-use/browser-use-sdk)
- The docs also say "A call that has started can't be taken back: if the response is then cut off … the action still occurs, and Claude never reads its result." — [Claude docs](https://platform.claude.com/docs/en/agents-and-tools/tool-use/browser-use-sdk)
- The docs recommend a fresh minimal-privilege container or VM per session, no credentials in the environment, and a fresh browser profile, with the API-calling code kept outside the browser container — [Claude docs](https://platform.claude.com/docs/en/agents-and-tools/tool-use/browser-use-sdk)
- Token overhead: declaring the browser toolset adds about 6,600 input tokens per request, and the computer toolset about 4,500. Screenshots are billed as image input — [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- The toolsets "aren't currently available as agent tools in Claude Managed Agents" — [search summary citing Claude docs](https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool)

**Benchmarks (read with care: the versions differ)**
- Anthropic's Opus 5.5 launch (22 Sep 2026) reports **OSWorld 2.1 (partial credit): Opus 5.5 81.8%, Fable 5.1 80.7%, Opus 5 74.0%**. It also reports AutomationBench at 40.0% for Opus 5.5 vs 41.4% for GPT-6 Astra, and GDPval-AA v2.1 Elo of 1846 vs 1542 for GPT-6 Astra — [Anthropic: Claude Opus 5.5](https://www.anthropic.com/news/claude-opus-5-5)
- A secondary write-up notes that "Opus 5.5 scores 81.8% with partial credit, so the strict completion rate sits lower" — [aicatchup](https://aicatchup.com/news/claude-opus-5-5)
- On OSWorld-Verified (the older suite), aggregators as of 18 Nov 2026 list claude-fable-5 at about 86.0% as the best plain model, Yutori Navigator n2 at 85.3%, and Opus 4.8 and Opus 5 at 83.4%. The best agent framework (Intelligence-Indeed) is reported at 90.19% — [Yutori leaderboard](https://yutori.com/leaderboards/osworld-verified); [Steel leaderboard](https://leaderboard.steel.dev/leaderboards/osworld/). One leaderboard lists Qwen3.8-Max at 86.1 first; this could not be verified — [scholarcompass](https://scholarcompass.net/en/tasks/computer-use-agents/benchmarks/osworld-verified)
- **Contradiction:** an aggregator says that on the harder long-horizon "OSWorld 2.0" (108 tasks), **Opus 5 leads at 44.3%**. Anthropic reports Opus 5 at 74.0% on OSWorld 2.1 with partial credit, which suggests the 44% figure is strict completion and/or a different version — [presenc.ai](https://presenc.ai/research/osworld-computer-use-leaderboard-2026) vs [Anthropic](https://www.anthropic.com/news/claude-opus-5-5)
- OpenAI: `computer-use-preview` (CUA, OSWorld 38.1% in 2025) was reportedly retired on 23 Jul 2026. GPT-6 Astra is reported at "72.6% on OSWorld 2.0 Offline". Both claims come from aggregators and were not confirmed on OpenAI's site — [cloudprice](https://cloudprice.net/models/openai-computer-use); [o-mega](https://o-mega.ai/articles/gpt-6-astra-computer-use-what-72-6-osworld-means-2026); [OpenAI computer-use guide](https://developers.openai.com/api/docs/guides/tools-computer-use)
- Gemini: the 2.5 Computer Use model launched in preview on 7 Oct 2025, and Gemini 3-series models support computer use directly. One source says the tool left preview on 30 Oct 2026 (unverified) — [Google blog](https://blog.google/technology/google-deepmind/gemini-computer-use-model/); [Vertex docs](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/computer-use?authuser=3)
- A vendor blog estimates computer-use cost at $0.01–$0.20 per task. Low confidence — [leanopstech](https://leanopstech.com/blog/computer-use-api-cost/)
- Browser Use's "97% on Online-Mind2Web" appears only in a blog post and is not independently reproduced — [michaellivs blog](https://michaellivs.com/blog/state-of-browser-use-2026/)

**Prompt injection: the deciding issue for "act on my behalf"**
- AgentBreaker (ISSTA, Oct 2026) reports context-aware indirect prompt-injection success of **71.7%–100%** against five web agents on 60 Online-Mind2Web pages. Its defenses cut that to 1.7% — [AgentBreaker paper](https://doi.org/10.1145/3832165)
- A WebArena study (Prismata) reports an average attack success of 85.5% without defense and 0.7% with it. Benign task success was only 29.9%, falling to 26.6% with the defense on — [Help Net Security](https://www.helpnetsecurity.com/2026/07/17/xss-web-agent-prompt-injection/)
- VentureBeat reports that Anthropic's browser agent was hijacked 31.5% of the time before safeguards engaged. Another article says 23.6%. These figures conflict and neither was verified against Anthropic's primary source — [VentureBeat](https://venturebeat.com/security/anthropic-browser-agent-hijacked-31-percent-before-safeguards-engaged)
- Anthropic says Opus 5.5 "matches or beats Opus 5 in every setting we tested", including computer use and browsing. It also says Opus 5.5 ties Fable 5.1 for the lowest injection success on a Gray Swan benchmark, that a classifier screens actions before they run, and that it is "much less likely" to take hard-to-reverse actions (not "never") — [Anthropic](https://www.anthropic.com/news/claude-opus-5-5)

**Hosted and scheduled agents**
- Claude Managed Agents are billed at standard tokens plus **$0.08 per session-hour** of `running` time. Idle time spent waiting on a user or a tool confirmation is not billed, and there is no batch discount. The worked example in the docs is a one-hour Opus 5.5 session costing $0.58, or $0.43 with caching — [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- Scheduled deployments (cron with an IANA timezone) and vault-stored environment variables are in **public beta**. Per a guide: each run gets a random start delay of 5 s to 9 min, with up to 1,000 schedules per organisation — [Claude blog: What's new in Managed Agents](https://claude.com/blog/whats-new-in-claude-managed-agents); [secondary guide](https://animaapp.com/blog/agentic/claude-managed-agents/)
- Managed Agents run in an Anthropic cloud sandbox by default; self-hosted sandboxes are also supported — [Claude blog](https://claude.com/blog/claude-managed-agents)

### Inferences
- **Estimated cost per browser task** (my arithmetic, not a vendor figure): a 30-step task on Opus 5.5 with caching comes to about $0.30–$0.60, and roughly half that on Sonnet 5.5 ($2/$10). The 6.6k-token toolset overhead is cached after the first step.
- **Safe for a public website:** read-only research such as comparing prices across sites, checking availability, finding the cancellation page and reading the terms. Also safe: filling a form in a sandboxed browser and stopping at the submit or pay step with a screenshot for the user. The user then finishes it themselves, or approves each click through `confirm`.
- **Not safe yet:** an unattended agent that signs into the user's accounts, pays or cancels. Injection success rates of 70–100% on undefended agents, the docs' own warning that consequential clicks can't be told apart by tool name, and the fact that a started action cannot be undone all rule it out. Holding a visitor's credentials would also break the project's "share links work with no keys" spirit.
- Scheduled Managed Agents suit "watchers" well: a daily price-drop check, a weekly digest of a page, a renewal-date reminder found by reading an inbox the user connected. They are cheap: a few minutes of runtime is under $0.01, so tokens dominate the cost.

### Gaps
- No primary OSWorld (os-world.github.io) or WebArena leaderboard page was fetched, so the December 2026 standings are from aggregators.
- No primary figures were found for the OpenAI Operator successor ("ChatGPT agent" API) or for Browserbase. Browser Use's benchmark is a blog claim only.
- No strict (non-partial) completion rate for Opus 5.5 on OSWorld 2.1 was found.

## 2. Research and grounding: web search and fetch tools, and deep-research APIs

### Takeaway
Grounded search is now a commodity. Claude's web search costs $10 per 1,000 searches, web fetch is free beyond tokens, and code execution is free when either is present. Deep-research reports cost roughly $0.20–$7 each, depending on vendor and depth. Vendors publish no accuracy figure per report, and the naming and status of the products are unstable.

### Cited Findings
- Claude web search costs **$10 per 1,000 searches** plus tokens. Web fetch has **no additional charge** (an average web page is about 2,500 tokens and a research PDF about 125k). Code execution is free when `web_search_20260209` or `web_fetch_20260209` (or later) is in the request — [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- Opus 5.5 scores 67.7% on Humanity's Last Exam with tools, vs 57.2% for GPT-6 Astra — [Anthropic](https://www.anthropic.com/news/claude-opus-5-5)
- Google's Deep Research agent (**preview**) is estimated at about $1–$3 per task, or $3–$7 on the Max tier. These are Google's own estimates as reported by an aggregator — [hyperresearch](https://hyperresearch.ai/alternatives/deep-research-pricing); [scispace](https://scispace.com/guides/deep-research-api-comparison)
- OpenAI's deep research guide still lists o3-deep-research at $10/$40 and o4-mini-deep-research at $2/$8 per MTok, with web search at $10 per 1,000 calls. One illustrative estimate puts a newer gpt-5.6-sol setup at about $280 per 1,000 reports (about $0.28 each). These are secondary figures — [tokenmix](https://tokenmix.ai/blog/openai-deep-research-api); [scispace](https://scispace.com/guides/deep-research-api-comparison)
- Perplexity: sources conflict on whether `sonar-deep-research` ended on 27 Sep 2026 or became the high-effort level of the Agent API. Agent API fees are reported as $2.50 per 1,000 searches and $0.50 per 1,000 URL fetches plus tokens, with an "xhigh" run costing about $0.22–$0.78 — [cloudzero](https://www.cloudzero.com/blog/perplexity-api-pricing/); [parallel.ai](https://parallel.ai/articles/the-fastest-deep-research-apis-for-ai-agents-in-2026)
- Hallucination: AA-Omniscience measures how often a model answers wrongly when it should abstain. Leaders on different snapshots range from about 1% to 17%, and the v1.1 dataset change makes snapshots incomparable — [Artificial Analysis Omniscience](https://artificialanalysis.ai/evaluations/omniscience); [AA-Omniscience paper](https://arxiv.org/html/2511.13029v1)

### Inferences
- A home-built "deep research" on Claude (Opus 5.5 plus about 20–40 searches and fetches with caching) would cost roughly $0.50–$2 per report by my estimate: search fees of $0.20–$0.40 plus tokens. That is in line with the vendors' figures and keeps citations under the app's control.
- Grounding with fetch and citations is the main defence against stale prices and hallucinated facts (see section 5). Any tool that quotes prices or opening hours should fetch them live and show the source link.

### Gaps
- No independent quality benchmark comparing deep-research reports (for example DeepResearch Bench with December 2026 entries) was retrieved.
- Official per-report prices for OpenAI's and Perplexity's current deep-research products could not be confirmed on the vendors' own pages.

## 3. Documents and data: long context, PDFs with citations, extraction to JSON, spreadsheets, and generating files

### Takeaway
1M-token context comes at standard price on Claude 4.6+ (but not on Haiku 5.5, which is priced up above 100k tokens). Built-in docx, pptx, xlsx and pdf Skills plus code execution make file generation a solved API feature. Extraction is good but not "set and forget": the best key-field accuracy on invoices is about 91%, and small specialised parsers beat frontier LLMs at page parsing. Products should therefore show the extracted fields for the user to confirm.

### Cited Findings
- "Claude 4.6 and later models (except Claude Haiku 5.5) … include the full 1M token context window at standard pricing. (A 900k-token request is billed at the same per-token rate as a 9k-token request.)" — [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- Haiku 5.5 costs **$0.10 in / $0.50 out per MTok** up to a 100k-token prompt and $0.50 / $2.50 above it. Sonnet 5.5 costs $2/$10 and Opus 5.5 $4/$20. Batch is 50% off, and the Opus and Sonnet 5.5 cache hits are priced at 0.05x the base input price — [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- Claude 4.7+ uses a newer tokenizer that produces about 30% more tokens for the same text — [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- Code execution: 1,550 free hours per organisation per month, then $0.05 per container-hour with a 5-minute minimum. Files in the request are billed even if the tool isn't called — [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing); [Code execution docs](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool)
- The pre-built Agent Skills IDs are `docx`, `pptx`, `xlsx` and `pdf`. The API container reportedly has no network access and no runtime package installs — [secondary: omidsaffari](https://omidsaffari.com/blog/best-claude-skills); [aitoolsreview](https://aitoolsreview.co.uk/insights/claude-computer-use-skills-files-ga)
- Files API (secondary, unconfirmed): file operations are free, with a 500 MB per-file limit and 1 TB per organisation — [explainx](https://explainx.ai/blog/claude-platform-computer-use-browser-skills-files-api-ga-august-2026)
- Opus 5.5 scores 89.0% on "Chartography (with tools)", a chart-reading benchmark. In a customer test it built an Excel financial model and turned it into an executive deck, and Hebbia reported 86.6% coverage vs 60.3% for Opus 5 — [Anthropic](https://www.anthropic.com/news/claude-opus-5-5)
- OmniDocBench (page parsing): small specialised parsers lead at 96.91 vs 92.91 for Gemini 3 Pro (secondary). In a vendor test, the prompt alone moved Claude Opus 4.6 from 82.5 to 90.2 overall — [digyai](https://digyai.com/insights/ai-document-processing/); [Qubika](https://qubika.com/blog/databricks-ai-parse-document-omnidocbench-benchmark/)
- Invoices: GPT-4o got 73.3% of fields right on real invoices, and the **best key-field score on the IDP Leaderboard is 91.1%**. Both figures are secondary; the leaderboard itself was not opened — [digyai](https://digyai.com/insights/ai-document-processing/)
- OmniDocBench "does not prove production KIE reliability for your vendors, tax IDs, currencies…" — [Codesota](https://www.codesota.com/ocr)
- New 2026 benchmarks exist for this: ExtractBench (schema-guided enterprise extraction) and ParseBench. Their results were not retrieved — [ExtractBench](https://arxiv.org/pdf/2607.29677); [ParseBench](https://arxiv.org/pdf/2604.08538); [RealDocBench](https://arxiv.org/pdf/2606.07401)

### Inferences
- **Estimated costs** (my arithmetic): a receipt photo or one-page form on Haiku 5.5 (about 2–4k tokens in, 500 out) costs about $0.0005, effectively free. A 50-page bank statement (about 60k tokens in, 3k out) costs about $0.009 on Haiku and $0.30 on Opus 5.5. A 300-page contract read in full (about 400k tokens) costs about $1.60 input on Opus 5.5, or about $0.08 for later questions against the cached document.
- With about 90% field accuracy, a tool like "snap a receipt → expense row" or "bank statement → categorised budget" is useful if the UI highlights low-confidence fields and the totals are checked in code (the sum of line items equals the total).
- File output (a CV docx, a budget xlsx with live formulas, a pptx from notes) is reliable through Skills and code execution. The artifact is checkable, so mistakes are visible rather than silent.

### Gaps
- No primary Anthropic docs page on PDF citations accuracy or a "citations" benchmark was fetched.
- No current table-QA accuracy figures for spreadsheet analysis (for example by Claude with code execution) were found beyond Chartography.

## 4. Generation for daily use: personal-style writing, small apps, slides, practical images, short video and music

### Takeaway
Practical images with readable text are now cheap ($0.03–$0.21 per image) and good enough for invitations, flyers and product shots. Slide decks come from the pptx Skill or HTML. Small apps and games from a prompt are a core strength of frontier coding models. Short video and music were not researched within budget.

### Cited Findings
- Google Nano Banana 2.1 costs about **$0.034 per 1K image**, $0.050 at 2K and $0.113 at 4K ($30 per 1M image-output tokens). Nano Banana 3 launched on 8 Dec 2026 at the same roughly $33.60 per 1,000 images at about 1 MP — [StackSpend](https://www.stackspend.app/blog/model-selection/image-generation-models-october-2026); [December leaderboard roundup](https://iotdigitaltwinplm.com/image-generation-model-leaderboard-december-2026-nano-banana-3-gpt-image-flux-seedream-compared-elo-editing-benchmarks/); [budgetpixel arena](https://budgetpixel.com/arena/leaderboard)
- GPT Image high quality costs about $0.21 per image. One benchmark lists "GPT Image 2.6" at $0.044 per image with a quality score of 0.75 vs 0.598 for Nano Banana 2.1. The version naming (2.5 vs 2.6) conflicts across sources — [tech-insider](https://tech-insider.org/best-ai-image-generator-2026/); [AIMultiple](https://aimultiple.com/text-to-image-models)
- As of October 2026, GPT Image 2.5 led every category including text rendering and editing, with MAI-Image-2.6 second. GPT Image and Ideogram 4.0 were recommended for text-heavy work. FLUX 3.1 launched on 3 Dec 2026 — [llms.blog](https://www.llms.blog/posts/gpt-image-2-5-vs-nano-banana-2-1-which-ai-image-model-should-you-use-october-2026); [budgetpixel](https://budgetpixel.com/arena/leaderboard)
- Coding strength, the basis for "make me a small app or game": Opus 5.5 scores Terminal-Bench 4.0 66.4%, FrontierCode 54.4% and CursorBench 4.0 57.8% — [Anthropic](https://www.anthropic.com/news/claude-opus-5-5)
- Slides: in Anthropic's customer test, Opus 5.5's presentation was "easier to read" than Opus 5's, while Rogo found its slides "denser" — [Anthropic](https://www.anthropic.com/news/claude-opus-5-5)

### Inferences
- The project's existing fal provider can likely serve the image tier: invitation and card makers, product shots on a clean background, diagrams. A Claude-written SVG or HTML is a cheaper and more exact route for diagrams and logos where text must be exact.
- "Prompt → playable mini-app" fits the project's shareable-link model: the generated HTML is stored as an immutable row like rituals. Running the output in a sandboxed iframe is required.

### Gaps
- No research was done on personal-style writing (few-shot style imitation quality), short-video APIs (Veo, Sora, Kling successors) or music APIs, due to the call budget.
- No text-rendering-specific leaderboard for December 2026 was found.

## 5. Memory and personalization; planning and reasoning failure modes

### Takeaway
Memory is mostly a pattern rather than a priced product: file-based memory, or embeddings with retrieval in the app's own store. Models are strong at reasoning but still fail on facts and prices they recall rather than fetch. Arithmetic should go through code execution.

### Cited Findings
- Claude's memory for agents is file-based: Claude writes notes to a `/memory` directory and reads them at session start. No separate pricing was found — [secondary: suprmind](https://suprmind.ai/hub/claude/features/); [developersdigest](https://www.developersdigest.tech/blog/claude-skills-breaking-llm-memory-barriers)
- AA-Omniscience defines hallucination as answering wrongly instead of abstaining. Rates vary widely by model, about 1–17% on different snapshots — [Artificial Analysis](https://artificialanalysis.ai/evaluations/omniscience)
- Opus 5.5 "often suspects it is being evaluated," which limits how well testing predicts real-world behaviour. Building evaluations that catch every failure "remains an unsolved problem" — [Anthropic](https://www.anthropic.com/news/claude-opus-5-5)
- Thinking can no longer be disabled on Opus 5.5 — [Anthropic](https://www.anthropic.com/news/claude-opus-5-5)

### Inferences
- For planners (trips, budgets, schedules), the reliable pattern is: the LLM produces structured constraints and code execution does the maths. The free code execution with web tools makes this nearly zero marginal cost. Prices and opening hours must be fetched live and cited, never recalled.
- Per-browser memory fits the project's existing `x-client-id` model: store a small profile and notes in SQLite and inject them into prompts with caching.

### Gaps
- Embeddings APIs (Voyage, OpenAI, Gemini), their prices, and local embedding models (EmbeddingGemma or Qwen3-Embedding successors) were not researched within budget.
- No benchmark on scheduling or constraint-solving accuracy was retrieved.

## 6. Open-weight models on a 10 GB GPU, and cheap hosted ones

### Takeaway
On a 10 GB RTX 3080, the realistic local LLMs are Gemma 4 12B (Q4, about 7.2 GB) or Qwen3.5 9B (about 6.6 GB). gpt-oss-20b (about 12–14 GB) does not fit fully. For most of the text tasks above, Haiku 5.5 at $0.10/$0.50 per MTok is cheaper than the effort of running models locally.

### Cited Findings
- Gemma 4 12B Q4_0 is about 7.2 GB and is the most-cited 12 GB choice. Qwen3.5 9B is about 6.6 GB in Ollama. gpt-oss-20b is about 12.1 GB and "does not fit" a roughly 10.8 GB budget without offloading to system RAM. Gemma 4 26B-A4B (about 18 GB) and Qwen3.5 35B-A3B (about 22 GB) do not fit. All of these come from blog roundups, not benchmarks — [binmage](https://www.binmage.com/best-local-llm/); [vdf.ai](https://vdf.ai/blog/best-local-llm-by-vram/); [morphllm](https://www.morphllm.com/best-ollama-models)
- Haiku 5.5 costs $0.10 / $0.50 per MTok (≤100k-token prompts) and $0.05 / $0.25 batch, with toolset support for browser and computer use — [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing); [Claude docs](https://platform.claude.com/docs/en/agents-and-tools/tool-use/browser-use-sdk)

### Inferences
- **Overall capability map (synthesis of the sections above):**

| Capability | Reliability now | Main APIs | Typical cost per task | Everyday product |
|---|---|---|---|---|
| Read-only web research and price comparison | High with live fetch and citations | Claude web search/fetch, Gemini Deep Research (preview), Perplexity Agent API | $0.05–$2 | "Find the cheapest X" or "summarise reviews" with sources |
| Browser form-fill to the submit step | Good (about 80%+ partial on OSWorld), injection risk high | Claude browser toolset (beta), Gemini CU, OpenAI CU | about $0.3–$0.6 (est.) | Pre-filled applications; a cancellation-flow finder |
| Unattended purchase or cancellation | Not safe | — | — | Avoid; human approval per step |
| Scheduled watchers | Good | Managed Agents scheduled deployments (beta) | Under $0.05 per run | Price-drop and renewal alerts, weekly digests |
| Receipt and form → JSON | About 90% fields; must be verified | Haiku 5.5 vision, specialised parsers | About $0.001 | Expense snap, warranty vault |
| Long PDF Q&A (contracts, manuals) | Strong; 1M context at flat price | Opus or Sonnet 5.5 | $0.1–$2 | "What does my lease say about…" |
| Spreadsheet analysis and file output | Strong (code execution, Skills) | Code execution and xlsx/pptx/docx Skills | Cents | Budget from bank CSV; CV or deck builder |
| Practical images with text | Good | Nano Banana 2.1/3, GPT Image, Ideogram via fal | $0.03–$0.21 | Invitations, flyers, product shots |
| Prompt → mini app or game | Strong | Opus/Sonnet 5.5 | $0.1–$1 | Shareable generated toys and tools |
| Local LLM on the RTX 3080 | Adequate for simple tasks | Gemma 4 12B, Qwen3.5 9B | Free (power) | Offline or private summarise and classify |

- Use the local GPU for privacy-sensitive and offline features, and for the existing image and TTS sidecar. Haiku 5.5 is the cost-efficient default for high-volume extraction.

### Gaps
- No independent benchmarks for Gemma 4 12B or Qwen3.5 9B on extraction or tool use were found. The VRAM figures come from SEO-style blogs.
- No coverage of cheap hosted open models (Groq, Together, OpenRouter pricing for Qwen3.5 or gpt-oss-120b) within budget.
