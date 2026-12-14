# AI-native multimodal learning formats for Study Packs (camera, voice, WebGL), with feasibility and cost

Research date: 2026-12-14. Prices are list prices found today; recompute before quoting them to users. "Codebase" citations are local files in this repo (`/home/robertwt7/Development/singularity`).

Reference prices used throughout (cited once here, reused in the inferences below):
- Claude per 1M tokens (input / output): Haiku 5.5 $0.10 / $0.50 (prompts up to 100K tokens; $0.50 / $2.50 beyond), Sonnet 5.5 $2 / $10, Opus 5.5 $4 / $20. The Message Batches API costs 50% of these. Source: the Anthropic model table bundled with the claude-api skill (cached 2026-11-03), which points to [claude.com/pricing](https://claude.com/pricing) for live prices.
- Claude image tokens: `ceil(w/28) × ceil(h/28)` visual tokens. Claude 4.7 and later models are "high-resolution tier": long edge up to 2,576 px and at most 4,784 visual tokens. Other models are capped at 1,568 px and 1,568 tokens. Anthropic's examples: a 1000×1000 image is 1,296 tokens, and a 4K image is 4,784 tokens on the high-res tier, which is about $19.14 per 1,000 images on Opus 5.5 — [Claude Vision docs](https://platform.claude.com/docs/en/build-with-claude/vision)
- fal.ai: FLUX.1 schnell $0.003/MP; FLUX.2 Flash $0.005/MP; FLUX 2 $0.012/MP; FLUX.1 dev $0.025/MP; Nano Banana $0.0398/image; Nano Banana Pro $0.15/image. Kokoro TTS $0.02 per 1k chars; Inworld TTS-1.5 Max $0.01 per 1k chars; Chatterbox TTS $0.025 per 1k chars; MiniMax Speech 2.8 HD $0.10 per 1k chars. Video: Wan 3.0 $0.05/s; Kling v2.6 Pro i2v $0.07/s; Kling v3 $0.14/s; Veo 3.1 Fast $0.15/s — [fal.ai pricing](https://fal.ai/pricing)

## Camera as input (photographing worksheets, whiteboards and textbook pages; handwriting feedback for maths; scanning objects for "learn about this")

### Takeaway
Use Claude vision for "snap a page into a Study Pack". It is cheap: a phone photo costs at most 4,784 input tokens, under a tenth of a cent on Haiku 5.5. It works on any phone, with no on-device requirement. Handwritten maths feedback is feasible for arithmetic and routine algebra. Research shows two specific failure modes, though: models silently "fix" a student's error while transcribing, and they are weaker at locating errors. Design the feature as "spot the step" with the student confirming, not as an authoritative grade. The browser-native OCR path (TextDetector) is not usable, and Gemini Nano image input is desktop-only.

### Cited Findings
- **Claude vision cost and limits.** Cost is `⌈width/28⌉ × ⌈height/28⌉` visual tokens. High-resolution tier (Claude 4.7 and later) allows a 2,576 px long edge and 4,784 tokens; the standard tier allows 1,568 px and 1,568 tokens. A 1000×1000 image costs about $1.30 per thousand on Haiku 4.5 and $5.18 per thousand on Opus 5.5; a 4K image costs about $19.14 per thousand on Opus 5.5 — [Claude Vision docs](https://platform.claude.com/docs/en/build-with-claude/vision)
- **Claude vision limitations.** Claude "might hallucinate or make mistakes when interpreting low-quality, rotated, or very small images under 200 pixels". Its spatial and coordinate outputs are approximate, its counts are approximate, and it will not identify people — [Claude Vision docs](https://platform.claude.com/docs/en/build-with-claude/vision)
- **Grading handwritten arithmetic.** On 288 handwritten responses from Ghanaian middle-schoolers, multimodal LLMs reached near-human accuracy (95%, κ = 0.90) but still struggled with students' mathematical illustrations — [arXiv 2603.00925](https://arxiv.org/html/2603.00925v1) (from search snippet; full paper not read)
- **Student work containing errors.** On DrawEduMath, a benchmark of real K-12 handwritten responses, 11 vision-language models were worse at describing student work that contains maths errors — [arXiv 2501.14877](https://arxiv.org/html/2501.14877v1)
- **Locating errors.** On FERMAT, a benchmark of more than 2,200 handwritten erroneous solutions, error-localisation accuracy rose when the handwriting was replaced with printed images or plain text — [arXiv 2501.07244](https://arxiv.org/html/2501.07244v2)
- **Over-correction.** Vision-language models often "fix" students' errors during transcription and so hide the mistakes that assessment needs to catch. The paper compares 15 models — [EMNLP 2026 main.476](https://aclanthology.org/2026.emnlp-main.476.pdf)
- **Prompting matters for transcription.** On real college handwritten maths, GPT-4.1-mini with OCR-specific prompting gave better transcriptions than Mathpix, and results were sensitive to prompt design — [arXiv 2603.00895](https://arxiv.org/pdf/2603.00895). In another study, GPT-4o with vision input gave the highest grading accuracy and feedback quality, and feedback stayed useful despite OCR errors — [arXiv 2506.04822](https://arxiv.org/html/2506.04822v2)
- **Human-in-the-loop grading.** LLM-assisted grading of handwritten maths cut grading time by about 23% while matching manual agreement in many cases. Each response was scored 5 times, and a human checked before release — [arXiv 2603.13083](https://arxiv.org/html/2603.13083v1)
- **TextDetector (Shape Detection API).** Text detection is listed as "In Progress" and sits behind a flag in Chrome; barcode detection shipped in Chrome 83 — [Chrome Shape Detection docs](https://developer.chrome.com/docs/capabilities/shape-detection). The spec scopes it to Latin-1 text and says browsers "MAY" provide it — [WICG text detection spec](https://wicg.github.io/shape-detection-api/text.html)
- **Gemini Nano image input.** The Prompt API accepts images (`HTMLVideoElement` uses the current frame; also canvas, `ImageBitmap`, `VideoFrame` and `Blob`) but only on Windows 10/11, macOS 13+, Linux, and Chromebook Plus. Android and iOS are not supported. It needs at least 22 GB free disk and either more than 4 GB VRAM or 16 GB RAM with 4 cores. Languages are en, ja, es, de and fr — [Chrome Prompt API docs](https://developer.chrome.com/docs/ai/prompt-api)
- **Existing building blocks.** The app already lazy-loads pdf.js 6 (`apps/web/src/coach/pdf.ts`), memoizes the camera in `engine.ts`, and runs slow jobs through `latestWins()` — Codebase: `/home/robertwt7/Development/singularity/AGENTS.md`

### Inferences
Each card below covers what the learner experiences, the models needed, cost per use, feasibility, and the evidence.

- **Format A, "Snap to Pack".**
  - *Experience:* The learner photographs a textbook page, worksheet or whiteboard (or several in a burst). About 10 s later the page "dissolves" in WebGL into flashcards, a quiz and key terms.
  - *Models and cost:* One Claude call with the image and a structured-output schema. A 12 MP phone photo is downscaled to at most 4,784 tokens on the high-res tier, so input costs about $0.0005 on Haiku 5.5, $0.0096 on Sonnet 5.5 and $0.019 on Opus 5.5. Adding about 2k output tokens of cards gives roughly $0.0015 on Haiku 5.5 or $0.03 on Sonnet 5.5 per page. Batch at 50% is not suitable here because this flow is interactive.
  - *Feasibility:* Works on desktop and phone at 390×844 (a camera capture plus upload of about 300–600 KB JPEG). Crop and deskew client-side before uploading, because rotated and low-quality images degrade accuracy.
  - *Evidence:* The anchor is the retrieval-practice evidence (see the grading section). This saves typing; it is not a new pedagogy.
- **Format B, "Show your working".**
  - *Experience:* The student photographs their handwritten solution. The app first shows the transcription, step by step. The student confirms or edits it ("is this what you wrote?"). Only then does it highlight the first wrong step and ask a Socratic question, rather than giving the answer.
  - *Why confirm first:* This directly counters the PINK over-correction failure. It also lets the app re-run error localisation on text, the condition where FERMAT found models do better.
  - *Models and cost:* Sonnet 5.5 or Opus 5.5 with adaptive thinking; about $0.02–0.06 per photo. Optionally sample 3–5 gradings and flag disagreement (the self-consistency approach in arXiv 2603.13083).
  - *Feasibility:* Phone-first; good. Honesty rule, matching the codebase's "coaches stay honest" principle: never state that a step is wrong when the samples disagree.
- **Format C, "Point and learn".**
  - *Experience:* The learner aims the camera at a leaf, a circuit board or a museum label and gets a 60-second micro-lesson plus three questions.
  - *Models:* Claude vision on a frame. On desktop, Gemini Nano can do a free first-pass "what is this" on capable machines.
  - *Feasibility:* High. Learning value is lower because it is shallow and incidental, unless it is tied to a pack's topic (for example, a biology pack prompting "find something with veins").
- Do not plan on TextDetector or Tesseract-class OCR as the main path. Claude vision understands layout and maths notation, and costs well under a cent per page on Haiku and Sonnet.

### Gaps
- I did not verify Tesseract.js's current version, accuracy on handwriting, or bundle size. No benchmark compares Claude 5.x specifically on handwritten maths; the studies use GPT-4o, GPT-4.1 and other VLMs.
- I could not confirm from a fetched page that Haiku 5.5 is in the high-resolution tier. The docs say "Claude 4.7 and later models", which implies it is.
- I did not research MediaPipe's object detector class list and accuracy for "point and learn".

## Camera as interaction (gesture and hand answers, head nod or shake, pose-based kinesthetic learning, sign-language fingerspelling, AR overlays on paper)

### Takeaway
This is where Singularity has no text-tool competitor. Gesture answering (finger count = option 1–4, thumbs up or down = true or false) and whole-body "stand in the answer zone" quizzes can reuse the app's existing MediaPipe hands, face and pose nodes, settle-gating libraries and synthetic test harness at zero marginal cost. The evidence that *active* embodied learning beats passive learning is supportive but general. Fingerspelling is feasible for static letters with a small landmark classifier, but needs training data and has known robustness issues. AR overlay on paper is the highest-wow, lowest-feasibility item.

### Cited Findings
- **What the app already has.** Gestures fire only for one settled hand (`GESTURE` in `lib/gestures.ts`). Posture uses face landmarks (`lib/posture.ts`). Rep Coach counts poses (`lib/reps.ts`). Landmarks are normalized 0..1 in display space with mirroring applied, and `engine.pin()` lets tests feed synthetic poses, faces and hands — Codebase: `/home/robertwt7/Development/singularity/AGENTS.md`
- **Accuracy caveat.** Rep, posture and gesture accuracy is synthetic-only and has never been checked against a real body — Codebase: `/home/robertwt7/Development/singularity/AGENTS.md`
- **Embodied learning.** A 2025 meta-analysis of 46 studies (66 effect sizes, 2010–2025) found that *active* embodied learning improves performance more than *passive* embodied learning — [Frontiers in Psychology 2025, PMC12411960](https://pmc.ncbi.nlm.nih.gov/articles/PMC12411960/). The overall g was not retrieved.
- **Fingerspelling in the browser (hobby project).** A browser-only pipeline uses MediaPipe Hands (21 landmarks per hand, up to 30 fps) plus a small TensorFlow.js network with no backend. Its author found that 250 or more *varied* samples per sign beat 1,000 near-identical ones — search summary of a DEV/Devpost project ([devpost SilentSign](https://devpost.com/software/silentsign))
- **Fingerspelling research.** An AAAI paper built a landmark-based fingerspelling dataset and designed its model to run in a web browser for a word-guessing game — [AAAI 2024](https://ojs.aaai.org/index.php/AAAI/article/download/30384/32449). Google and the Deaf Professional Arts Network ran an ASL fingerspelling competition built on MediaPipe landmarks — [TensorFlow blog, May 2023](https://blog.tensorflow.org/2023/05/american-sign-language-fingerspelling-recognition.html)
- **Fingerspelling accuracy claims.** A student project reports 99.13% test accuracy. That is a held-out split, not live use. Another project found that busy backgrounds produced spurious keypoints — [Stanford CS231n 2024](https://cs231n.stanford.edu/2024/papers/sign-language-recognition-with-convolutional-neural-networks.pdf); [CS231n live recognition](https://cs231n.stanford.edu/2024/papers/live-non-isolated-sign-language-recognition-using-transformers.pdf)

### Inferences
- **Format D, "Hands-up quiz" (gesture answering).**
  - *Experience:* An MCQ appears in the WebGL scene. The learner raises 1–4 fingers to pick an option and holds it for about 0.5 s (a settle ring fills), and particles burst on a correct answer. Thumbs up or down answers true/false.
  - *Models:* MediaPipe Hands, already in the app. Cost is $0.
  - *Feasibility:* Desktop and phone (front camera, phone propped up). The existing one-settled-hand gating limits false fires. Finger counting needs a new pure lib (`lib/fingers.ts`) tested on synthetic hands. Note the test browser ticks at about 5 fps.
  - *Learning value:* The same retrieval-practice value as tapping, plus novelty and accessibility (hands-free). It does not add pedagogy by itself.
- **Format E, "Nod or shake" true/false.**
  - Uses face-landmark yaw and pitch oscillation from the existing face node.
  - It is cheap, but a nod is easy to trigger by accident while reading. Pair it with an explicit "answer now" window.
- **Format F, "Body quiz" / kinesthetic.**
  - *Experience:* Answers are zones on the floor or screen: lean or step left or right, or raise the left or right arm. For geometry, the learner makes an angle with their arms (the elbow-shoulder vectors are measurable from pose landmarks) to show "60°". For physics, they act out a trajectory.
  - This fits the "active embodied" finding and the app's Rep Coach heritage, and has high wow for classrooms and kids.
  - *Feasibility:* Pose works at phone-on-the-floor framing, which the coaches already handle.
- **Format G, "Fingerspelling trainer".**
  - *Experience:* The app shows a word and the learner fingerspells it. Each letter lights up once a landmark classifier recognises the hand shape.
  - *Feasibility:* Static letters are feasible with a small classifier on the 21 landmarks; it is a "new node" plus a tiny model file.
  - *Caveats:* Letters with motion (J, Z in ASL — general knowledge, not verified this session) need temporal models, and real-world accuracy is unknown. The rule "ask the owner before retuning thresholds" applies. Involve Deaf community review before shipping, because the learning value depends on correct handshapes.
- **Format H, "AR paper overlay".**
  - *Experience:* The learner points at a printed worksheet, and answers, hints or 3D diagrams anchor onto the paper.
  - *Feasibility:* It needs page detection and homography tracking in the browser, which goes beyond the current MediaPipe stack. A cheap version is "freeze frame + overlay" rather than live tracking.
  - Low feasibility for now.

### Gaps
- No retrieved study directly compares gesture-based quiz answering with tapping for learning outcomes. The value claim rests on general retrieval-practice and embodiment evidence.
- I did not retrieve the overall effect size of the 2025 embodied-learning meta-analysis.
- I found no production-grade, openly licensed browser fingerspelling model with a validated real-world accuracy figure.

## Voice (oral exams and viva practice graded by an LLM, "explain it back to me", pronunciation, two-host podcast of your notes; TTS cost and quality)

### Takeaway
A **viva / oral-exam mode** and a **Feynman "explain it back"** mode are the strongest voice formats. Both reuse the Speaking Coach's speech-to-text and delivery libraries and cost cents per session on Sonnet 5.5. A **two-host podcast** of notes is cheap with Kokoro, either on fal (about $0.02 per 1k chars, so roughly $0.18 for a 10-minute episode) or free in-browser via kokoro-js (about an 86–325 MB one-time download). NotebookLM, now Gemini Notebook, already ships the podcast, interactive voice and quizzes, so a podcast alone is not a differentiator. Pronunciation scoring cannot be done with browser speech recognition alone.

### Cited Findings
- **Speech recognition in the app today.** In Chrome, speech recognition goes through Google's servers. On-device `processLocally` crashed the Playwright Chromium tab and was removed. Voice cloning requires a live-recorded consent line and is bound to the recording browser's client ID. The F5-TTS sidecar is unverified on real hardware — Codebase: `/home/robertwt7/Development/singularity/AGENTS.md`
- **Gemini Nano audio input.** The Prompt API accepts audio (`AudioBuffer`, `ArrayBuffer`, `Blob`) but requires a GPU, and it is desktop-only with en, ja, es, de and fr — [Chrome Prompt API docs](https://developer.chrome.com/docs/ai/prompt-api); text, image and audio input are in the April 2026 web Intent to Ship — [blink-dev Intent to Ship](https://groups.google.com/a/chromium.org/g/blink-dev/c/iR6R7-nQeHI)
- **kokoro-js.** It runs the 82M-parameter Kokoro model in the browser via Transformers.js on WebGPU or WASM. The README example uses `dtype: "q8"` on WASM and recommends fp32 on WebGPU — [kokoro-js on npm](https://www.npmjs.com/package/kokoro-js). One write-up reports about 325.5 MB of fp32 weights on the WebGPU path — [DEV: Kokoro in browser](https://dev.to/emojiiii/running-kokoro-82m-onnx-tts-model-in-the-browser-eeh). A third-party summary says quantized ONNX builds go down to 86 MB — [AlphaSignal](https://alphasignal.ai/model/kokoro-82m-shrinks-to-86mb-and-runs-free-tts-in-any-browser). Kitten TTS WebGPU weights are 24–78 MB — [kitten-tts-webgpu README](https://unpkg.com/kitten-tts-webgpu@0.1.1/README.md)
- **Hosted TTS prices.** Kokoro $0.02 per 1k chars; Inworld TTS-1.5 Max $0.01 per 1k; Chatterbox $0.025 per 1k; MiniMax Speech 2.8 HD $0.10 per 1k (Turbo $0.06); Index TTS 2.0 $0.002 per second; Chatterbox speech-to-speech $0.015 per minute — [fal.ai pricing](https://fal.ai/pricing)
- **NotebookLM / Gemini Notebook.**
  - Audio Overviews reached 50+ languages — [Google blog](https://blog.google/technology/google-labs/notebooklm-audio-overviews-50-languages).
  - Video Overviews reached 80+ languages, and Audio Overviews in those languages became full-length — [Google blog, Aug 2025](https://blog.google/technology/google-labs/notebook-lm-audio-video-overviews-more-languages-longer-content/).
  - In September 2026 it was reportedly renamed Gemini Notebook and added three things: real-time voice conversation with a notebook in "nearly 100 languages"; "Learning Overviews" (summaries, infographics, quizzes, flashcards); and 60-second short Video Overviews — [Android Authority, Sep 2026](https://www.androidauthority.com/gemini-notebook-new-features-september-2026-3711726/). This comes from a single outlet and was not confirmed on a Google page.
- **Self-explanation evidence.** In the Dunlosky-based meta-analysis, self-explanation and elaborative interrogation have "moderate" support, and practice testing has "high" support. That analysis covers 242 studies with an overall mean effect of 0.56 across the 10 techniques — [Donoghue & Hattie 2021, Frontiers in Education](https://www.frontiersin.org/articles/10.3389/feduc.2021.581216/full). A Utrecht study found mixed results: no effect of written explaining in one experiment, and a benefit of self-explaining in another — [Utrecht study](https://dspace.library.uu.nl/bitstream/handle/1874/413782/1_s2.0_S0959475220307337_main.pdf?sequence=1)

### Inferences
- **Format I, "Viva" (oral exam).**
  - *Experience:* A cloned or stock examiner voice asks an open question from the pack. The learner answers aloud while the camera stays live. Speaking Coach delivery metrics (filler words, pace) feed in. A Claude rubric grade arrives with a follow-up probing question ("you said X; why does that hold for Y?"). It ends with a score card and a shareable challenge link.
  - *Cost:* About 10 turns × (3k input + 400 output tokens) on Sonnet 5.5 ≈ $0.10 per session; Haiku 5.5 ≈ $0.005. Examiner TTS from browser `speechSynthesis` is free; Kokoro on fal ≈ $0.02 per 1k chars.
  - *Feasibility:* Desktop and phone. Chrome speech recognition works on Android Chrome; iOS Safari support was not verified.
  - *Evidence:* Retrieval practice ("high" support) plus elaboration.
- **Format J, "Explain it back" (Feynman).**
  - *Experience:* The learner explains a concept to a "confused student" avatar, a WebGL character whose face reacts. Claude listens for gaps against the source material and asks naive questions.
  - This is the same machinery as the viva, with a role reversal. Self-explanation evidence is "moderate".
- **Format K, "Notes podcast" (two hosts).**
  - *Flow:* Claude writes a two-voice script, then TTS renders it.
  - *Cost:* A 10-minute episode is about 1,500 words, or about 9,000 characters.
    - Kokoro on fal ≈ $0.18; Inworld ≈ $0.09; MiniMax HD ≈ $0.90.
    - Script ≈ 10k input + 2.5k output tokens, about $0.045 on Sonnet 5.5 or $0.002 on Haiku 5.5.
    - In-browser Kokoro costs $0 marginal but needs a 86–325 MB first download and WebGPU for speed. It is impractical on a low-end phone; generate server-side for phones.
  - *Differentiation:* Gemini Notebook already does this, plus interactive voice. Singularity's angle should be "interrupt the hosts with your voice and they quiz *you*", or hosts in the learner's own consented cloned voice. The consent guardrail stays: voice is recorded live, `CONSENT_LINE`, client-bound.
- **Format L, "Pronunciation coach".**
  - Browser speech recognition returns words, not phoneme-level scores, so a real pronunciation score needs a phoneme-alignment model or a hosted pronunciation-assessment API. Neither was researched here.
  - A cheaper honest version: compare the recognised text with the target phrase and play the reference TTS. Low-to-medium feasibility.

### Gaps
- No quality comparison (MOS or listener study) between Kokoro, F5-TTS, MiniMax and browser `speechSynthesis` was retrieved. F5-TTS latency and VRAM on an RTX 3080 are unverified (codebase note).
- I did not research Web Speech API support on iOS Safari or Firefox in late 2026.
- I did not research phoneme-level pronunciation APIs (for example, wav2vec2-phoneme in transformers.js, or hosted assessment APIs), their pricing or their accuracy.
- I found no study measuring learning gains from AI-generated two-host podcasts versus reading.

## Visual generation (LLM-generated diagrams, image-model visual mnemonics, WebGL concept maps, LLM-generated interactive 3D explainers and simulations)

### Takeaway
Image generation is now cheap enough to illustrate every flashcard. FLUX.1 schnell costs $0.003 per megapixel, so a 20-card pack costs about $0.06. FLUX.1 dev ($0.025/MP) or Nano Banana ($0.04 per image) are the quality tier. LLM-generated diagrams and LLM-generated interactive simulations cost a few cents per artefact on Sonnet 5.5. Their risk is correctness and sandboxing, not cost. A concept map rendered as a 3D WebGL constellation is a natural "one bold move" for this app and needs only a structured-output call.

### Cited Findings
- **Image prices.** FLUX.1 schnell $0.003/MP; FLUX.2 Flash $0.005/MP; FLUX 2 $0.012/MP; FLUX.1 dev $0.025/MP (image-to-image $0.03/MP; with LoRAs $0.035/MP); Nano Banana $0.0398/image; Nano Banana 2 $0.08/image; Nano Banana Pro $0.15/image — [fal.ai pricing](https://fal.ai/pricing)
- **Existing building blocks.** The app already has a fal provider and a local sidecar for image generation, troika-three-text for 3D text, three 0.180, and a node system in which "a new model or effect is one new node file" — Codebase: `/home/robertwt7/Development/singularity/AGENTS.md`
- **Claude pricing.** Sonnet 5.5 costs $2 / $10 per 1M tokens and Opus 5.5 costs $4 / $20 (see the reference prices at the top) — [claude.com/pricing](https://claude.com/pricing)

### Inferences
- **Format M, "Mnemonic cards".**
  - Each hard card gets a Claude-written visual mnemonic prompt (for example, "mitochondria → a power station shaped like a bean"), rendered by FLUX schnell at 1 MP.
  - *Cost:* $0.003 per image, so a 20-card pack ≈ $0.06. FLUX dev ≈ $0.50 per pack; Nano Banana ≈ $0.80 per pack.
  - The local RTX 3080 sidecar would cost $0 marginal but is unverified.
  - *Feasibility:* Works on all devices, because the images are just assets.
- **Format N, "Living diagrams".** Claude emits Mermaid or SVG for processes and cycles, rendered in the DOM or as textures in the scene. Output is about 1–3k tokens, so ≈ $0.01–0.03 on Sonnet 5.5.
- **Format O, "Concept constellation".**
  - Claude returns a JSON graph (nodes, edges, prerequisite links) using structured output. The graph renders as a 3D force-directed WebGL star map; each star opens its cards.
  - Mastery from quiz results lights stars up, and the `--aura` accent fits the app's look.
  - Cost ≈ $0.01–0.05 per pack.
- **Format P, "Generated simulation".**
  - Claude (Sonnet 5.5 or Opus 5.5) writes a self-contained HTML/JS/three.js widget for one concept (a pendulum, orbital mechanics, a supply-and-demand slider). The widget runs in a sandboxed iframe with `sandbox="allow-scripts"`, no same-origin access and no network.
  - *Cost:* About 6–10k output tokens, so ≈ $0.06–0.10 on Sonnet 5.5 or $0.12–0.20 on Opus 5.5.
  - *Risks:* Physics or maths correctness, plus performance on phones. Mitigate by having the LLM fill in parameter templates for a curated set of simulation kinds (pure-data "recipes", matching the codebase pattern) rather than writing free code.
  - Free-code generation is the jaw-drop path; templates are the reliable path.

### Gaps
- I did not retrieve evidence on the learning effect of AI-generated mnemonic images, or on accuracy problems such as garbled text or wrong anatomy in FLUX output for educational diagrams.
- I did not retrieve published reliability data for LLM-generated interactive simulations, or for how Claude artifacts sandbox them.
- I did not compare the diagram correctness of Mermaid versus SVG from LLMs.

## Short-form explainer video from notes (slides plus TTS narration in the browser versus video models; cost)

### Takeaway
Render explainers in the browser: three.js and WebGL scenes or slides, plus TTS narration, recorded with `MediaRecorder` or played live. That costs about $0.05–0.25 per minute and stays interactive. Generative video models cost $3–9 per 60-second clip on fal ($0.05–0.15 per second), which is too expensive for a free, no-signup app except as a keyed or owner-only feature. Google already ships 60-second "short" Video Overviews.

### Cited Findings
- **Video model prices.** Wan 3.0 $0.05/s; Kling v2.6 Pro image-to-video $0.07/s; Kling v3 Pro or Standard $0.14/s; Veo 3.1 Fast $0.15/s — [fal.ai pricing](https://fal.ai/pricing)
- **Google's offering.** Video Overviews launched in NotebookLM in July 2025 — [Google blog](https://blog.google/technology/google-labs/notebooklm-video-overviews-studio-upgrades/). They expanded to 80+ languages — [Google blog](https://blog.google/technology/google-labs/notebook-lm-audio-video-overviews-more-languages-longer-content/). A 60-second short format was reported in September 2026 — [Android Authority](https://www.androidauthority.com/gemini-notebook-new-features-september-2026-3711726/)

### Inferences
- **Format Q, "60-second explainer".**
  - Claude writes a shot list as pure data: scenes, on-screen text, narration lines and node-graph effects. The existing scene engine plays it, with Kokoro narration and particles and troika text animating the key terms.
  - *Cost:* Script ≈ $0.01–0.03 (Sonnet 5.5); TTS for about 900 chars ≈ $0.02 (fal Kokoro), or $0 with browser TTS.
  - Shareable as a link, because the recipe replays on the visitor's device. That matches the "rituals are immutable data" model and needs no stored video files.
- **Video models.**
  - One 5-second Wan clip for a hook ($0.25) is affordable. A full 60-second clip ($3–9) is not affordable for anonymous users.
  - Gate it behind the visitor's own fal key (the BYO-key path already exists).
- Software GL in the test browser runs at about 2.5 fps (codebase note), so recording quality can't be verified in CI. Verify recording on real devices.

### Gaps
- I did not verify `MediaRecorder` capture of a WebGL canvas with mixed TTS audio on iOS Safari.
- I found no study comparing learning from AI-generated explainer videos with text.

## Live multiplayer (Kahoot-style real-time class games over WebSockets; host screen plus phones as buzzers; latency and scaling on one Hono/SQLite server)

### Takeaway
A classroom game (1 host plus 30–200 phones) is far below any reported Node WebSocket ceiling, so a single Hono process with `@hono/node-ws` and in-memory room state is enough. Write to SQLite only at round or game end, for leaderboards. Public benchmarks conflict widely, from "ws struggles around 1–2k Socket.IO clients" to "50–100k per process". Load-test the app's own server before promising school-wide events. The Singularity twist: phones answer by gesture or body (Formats D and F), and the host screen is the WebGL scene.

### Cited Findings
- **Library choice.** The server pins `@hono/node-ws` 1.3.0 (1.3.2 needs node-server 2.x) — Codebase: `/home/robertwt7/Development/singularity/AGENTS.md`
- **Latency under load.** At 10K subscribers, raw latency across five Node WebSocket stacks was "within a few milliseconds", but they diverged under pressure. The authors warn that numbers measured across an uncontrolled network are not properties of the server — [Evil Martians benchmark](https://evilmartians.com/chronicles/choose-your-fighter-benchmarking-5-websocket-servers-for-nodejs)
- **Low ceilings reported.** A Socket.IO-on-ws benchmark saw p95 latency creep to 15–20 ms, versus about 5 ms for uWebSockets.js, and failures at roughly 1,500–2,100 clients. This measures the Socket.IO overhead, not raw ws — [DEV: benchmarking Socket.IO servers](https://dev.to/sahaj-b/benchmarking-socketio-servers-4n9k)
- **High ceilings claimed.** A guide claims a single Node process handles roughly 50k–100k connections, without methodology — [DEV: scaling to 100k](https://dev.to/chengyixu/building-a-production-ready-websocket-server-with-nodejs-scaling-to-100k-connections-25mk)
- **Message throughput.** Node 20 ws handled about 19k messages per second in a simple test — [Lemire's blog](https://eklausmeier.neocities.org/lemire/blog/2023/11-25-a-simple-websocket-benchmark-in-javascript-node-js-versus-bun)
- **Quizzing evidence.** Classroom quizzing improves learning by about half a standard deviation (Hedges' g = 0.50; Yang et al. 2021), and lab studies show the same (Rowland 2014, g = 0.50). The effect disappears when initial retrieval success is below 50% — [NSF PAR summary](https://par.nsf.gov/servlets/purl/10518320)

### Inferences
- **Format R, "Arena" (live class game).**
  - The host opens a pack and gets a room code and QR. Phones join through a short link, with no signup.
  - Each question broadcasts as a small JSON message. Answers arrive as tap, gesture or voice, and the server time-stamps them on receipt for fairness. The host screen renders a WebGL leaderboard, with the aura colour coming from the room camera.
  - *Load:* 200 players × 1 answer per question is trivial next to the reported ~19k msg/s.
  - *Restarts:* Keep room state in memory, with a snapshot on each round end to SQLite, so a restart loses at most one round.
  - Camera answers run on each phone's MediaPipe, so the server sees only answer events. Video never leaves the phone, which keeps the "coaches never upload video" principle.
- **Question difficulty.** Rowland's finding (no benefit when initial success is below 50%) suggests adaptive question difficulty: the generator should target roughly 60–80% success.
- **Cost.** The server cost is a single small VM. LLM cost is incurred once per pack, not per player.

### Gaps
- I did not run or find an authoritative benchmark of `@hono/node-ws` specifically.
- I did not research mobile network jitter, or fairness techniques such as clock-offset estimation, from published sources.
- I found no source on Kahoot's own architecture or latency targets.

## Browser built-in AI status, late 2026 (Prompt API with multimodal input, Summarizer, Writer, Rewriter, Proofreader, Language Detector, Translator: availability, languages, constraints)

### Takeaway
Chrome's built-in AI is a desktop-Chrome progressive enhancement, not a foundation. Summarizer (Chrome 138), Translator and Language Detector are stable; Translator and Language Detector now also work on Android. The Prompt API reached the web in Chrome 148 with image and audio input. However, it needs Windows, macOS, Linux or Chromebook Plus, at least 22 GB free disk, more than 4 GB VRAM or 16 GB RAM, and five languages, and it has no Android or iOS support. Writer, Rewriter and Proofreader are still developer trial or origin trial. For a phone at 390×844, assume no on-device LLM and fall back to Claude via the server.

### Cited Findings
- **Status table** (from [Chrome built-in APIs overview, updated 2026-12-02](https://developer.chrome.com/docs/ai/built-in-apis)):

  | API | Status on the web |
  | --- | --- |
  | Translator | Chrome 138 desktop; Chrome 161 Android (includes Custom Tabs; not WebView) |
  | Language Detector | Chrome 138 desktop; Chrome 157 Android |
  | Summarizer | Chrome 138 stable |
  | Prompt API | Chrome 148 on the web; sampling parameters in an origin trial |
  | Writer | Developer trial |
  | Rewriter | Developer trial |
  | Proofreader | Developer trial in the table; the page text says it is in an origin trial |

  The page lists Prompt API extension availability inconsistently (138 versus 148).
- **Prompt API requirements and features.**
  - *Platforms:* Windows 10/11, macOS 13+, Linux, and ChromeOS on Chromebook Plus. Not Android, iOS or non-Plus ChromeOS.
  - *Hardware:* at least 22 GB free on the profile volume (the model is removed below 10 GB), and more than 4 GB VRAM, or 16 GB RAM with 4+ cores.
  - *Inputs:* Audio input needs a GPU. Image inputs include `HTMLVideoElement`, which uses the current frame.
  - *Languages and output:* en, ja, es, de and fr; output is text only.
  - *Constraints and context:* `responseConstraint` takes a JSON Schema or a regex. The context window is reported at runtime through `contextWindow` and `contextUsage`.
  - *Network:* An unmetered connection is needed only for the first download.
  - Source: [Chrome Prompt API docs](https://developer.chrome.com/docs/ai/prompt-api)
- **Prompt API ship status.** The April 2026 Intent to Ship covers text, image and audio input on the web, and notes the API had already shipped in extensions — [blink-dev Intent to Ship](https://groups.google.com/a/chromium.org/g/blink-dev/c/iR6R7-nQeHI). MDN says multimodal prompts first shipped in Chrome 148 — [MDN: Prompt API Multimodal](https://developer.mozilla.org/en-US/docs/Web/API/Prompt_API/Multimodal). An earlier multimodal origin trial ran from Chrome 139 to 144 — [Chrome blog](https://developer.chrome.com/blog/prompt-multimodal-origin-trial.md.txt)
- **The app's Translator wiring.** The app already uses Chrome's Translator, which needs a user click to download a language pack (`engine.services.translate.prepare()` is called from the Start button) — Codebase: `/home/robertwt7/Development/singularity/AGENTS.md`

### Inferences
- **Where on-device AI fits.**
  - Desktop Chrome on capable hardware can run free, private, offline features: Summarizer for a "TL;DR" of each chapter, Prompt API for instant hint generation and quick grading of short answers in 5 languages, and Prompt API image input for "what is this" frames.
  - Everything must fall back to Claude through Hono, because phones (the primary coach surface) get nothing from the Prompt API.
- **Translator on Android.** Translator's new Android support (Chrome 161) means "study this pack in your language" can be on-device on Android Chrome too.
- **Keep it optional.** Do not make Writer, Rewriter or Proofreader core features while they are in trial.

### Gaps
- Gemini Nano's actual context-window size and download size are not published as numbers (runtime only).
- I did not verify Safari, Firefox or Edge built-in AI equivalents in late 2026.
- Summarizer's supported platforms and languages were not stated on the overview page.

## Grading free-response answers with an LLM (reliability, rubric approaches, cost)

### Takeaway
LLM grading against an explicit rubric is good enough for *low-stakes formative feedback*, which is what Study Packs are. It is unreliable for high-stakes or specialist items. Human–AI disagreement concentrates on mid-quality answers. Mitigations with evidence include rubric conditioning, multiple samples with agreement as a confidence signal, and a human or student confirmation step. Cost is negligible: a short answer graded on Haiku 5.5 is about $0.0002, and on Sonnet 5.5 about $0.005.

### Cited Findings
- **Agreement as a confidence signal.** Rubric-conditioned LLM grading framed as judging can use agreement between model runs to decide when a human should review — [arXiv 2601.08843](https://arxiv.org/html/2601.08843v1)
- **Disagreement is concentrated mid-range.** In an ETS-linked 2026 study, human–AI disagreement clusters among mid-quality responses, while agreement stays high at the extremes — [arXiv 2605.07647](https://arxiv.org/html/2605.07647)
- **A negative high-stakes result.** In a postgraduate mechanical-ventilation study with ChatGPT-4o, ICC1 was 0.086 and Cohen's κ was about −0.08. Over 60% of grades fell outside acceptable limits, and the authors advise against LLM grading for postgraduate coursework. Agreement was worst on subjective or specialist rubric items — [arXiv 2505.04645](https://www.arxiv.org/pdf/2505.04645)
- **Sampling plus human check.** Five samples per response with a human check matched manual agreement in many cases and saved about 23% of grading time — [arXiv 2603.13083](https://arxiv.org/html/2603.13083v1)
- **Retrieval practice.** Practice testing has "high" support across 242 studies — [Donoghue & Hattie 2021](https://www.frontiersin.org/articles/10.3389/feduc.2021.581216/full)

### Inferences
- **Rubric design.**
  - Generate each question with its rubric at pack-creation time: 2–4 atomic, independently checkable criteria (for example, "mentions ATP synthase", "links the proton gradient to ATP"), using structured output.
  - Grade each criterion as met, partial or missing, with a quoted span from the answer as evidence.
  - Show the learner the criteria rather than a bare score. Let them contest a grade (one tap), which triggers a re-grade on a stronger model.
- **Model tiers.** Use Haiku 5.5 for the first pass (≈ $0.0002 per 300-token answer with about 1.5k tokens of rubric and context). When it is uncertain or the learner contests, escalate to Sonnet 5.5 with 3 samples (≈ $0.015).
- **Leaderboards.** Never put LLM-graded free-response scores on public challenge leaderboards. Keep leaderboards for objectively scored items (MCQ, gestures). This mirrors the codebase rule that "coaches stay honest".
- **On-device grading.** On desktop Chrome with Gemini Nano, `responseConstraint` JSON grading could run free and on-device. Its reliability against Claude is untested.

### Gaps
- No retrieved study evaluates Claude 5.x models specifically on short-answer grading.
- I did not read the full papers for exact κ or QWK numbers in the positive studies; figures come from search snippets.
- I found no study on learners' trust or reaction to contestable AI grades.

## Ranking of formats by wow factor × learning value × feasibility

### Takeaway
The top tier is **Viva / oral exam** (I), **Arena live class game with camera answers** (R + D/F), **Show your working** (B), **Snap to Pack** (A), **Body quiz** (F) and **Concept constellation** (O). Each scores high on all three axes and reuses what Singularity already has (STT plus Speaking Coach, MediaPipe gestures and pose, the WebGL scene, share links and leaderboards). Generative video, AR on paper and cloned-voice podcasts score high on wow but lose on cost or feasibility.

### Cited Findings
- **Learning-value anchors.** Practice testing has "high" support and self-explanation "moderate" — [Donoghue & Hattie 2021](https://www.frontiersin.org/articles/10.3389/feduc.2021.581216/full). Quizzing gives g = 0.50, with no benefit when initial success is below 50% — [NSF PAR](https://par.nsf.gov/servlets/purl/10518320). Active embodied learning beats passive — [PMC12411960](https://pmc.ncbi.nlm.nih.gov/articles/PMC12411960/)
- **Feasibility and cost anchors.** [Claude Vision docs](https://platform.claude.com/docs/en/build-with-claude/vision), [fal.ai pricing](https://fal.ai/pricing), [Chrome Prompt API docs](https://developer.chrome.com/docs/ai/prompt-api), and the handwriting-grading studies cited above.

### Inferences
Scores are 1–5 judgement calls by this researcher, informed by the findings above. Score = W × L × F, out of a maximum of 125. Cost per use is approximate.

| Rank | Format | Wow | Learning | Feasibility | Score | Approx. cost per use | Phone (390×844) |
|---|---|---|---|---|---|---|---|
| 1 | I. Viva / oral exam (voice answers, rubric grade, probing follow-ups, challenge link) | 4 | 5 | 4 | 80 | $0.005 (Haiku) – $0.10 (Sonnet) per session | Yes (Chrome STT; iOS unverified) |
| 2 | R. Arena: live class game, phones as buzzers with gesture or tap answers, WebGL host screen | 4 | 4 | 4 | 64 | ≈$0 per player; pack generation once | Yes |
| 3 | B. Show your working: handwritten maths photo, confirm transcription, Socratic first-error hint | 4 | 5 | 3 | 60 | $0.02–0.06 per photo | Yes (camera-first) |
| 3 | A. Snap to Pack: photo of page or whiteboard becomes cards and quiz | 3 | 4 | 5 | 60 | $0.0015 (Haiku) – $0.03 (Sonnet) per page | Yes |
| 3 | F. Body quiz: pose zones, arm angles, kinesthetic answers | 5 | 3 | 4 | 60 | $0 | Yes (phone on floor) |
| 3 | O. Concept constellation: 3D WebGL mastery map | 5 | 3 | 4 | 60 | $0.01–0.05 per pack | Yes (watch GPU load) |
| 3 | D. Hands-up quiz: finger-count and thumbs answers | 4 | 3 | 5 | 60 | $0 | Yes |
| 3 | J. Explain it back (Feynman) to a confused avatar | 3 | 4 | 5 | 60 | ≈ same as viva | Yes |
| 3 | M. Mnemonic cards with FLUX images | 4 | 3 | 5 | 60 | $0.06 per 20 cards (schnell) – $0.80 (Nano Banana) | Yes |
| 3 | P. Generated interactive simulation (sandboxed iframe) | 5 | 4 | 3 | 60 | $0.06–0.20 per widget | Partly (performance) |
| 11 | G. Fingerspelling trainer | 4 | 4 | 3 | 48 | $0 | Yes, but accuracy unknown |
| 11 | K. Two-host notes podcast (interruptible) | 4 | 3 | 4 | 48 | $0.10–0.25 per 10 min (fal Kokoro or Inworld plus script) | Yes (server TTS) |
| 13 | N. Living diagrams (Mermaid or SVG) | 3 | 3 | 5 | 45 | $0.01–0.03 | Yes |
| 14 | Q. 60-second explainer rendered in the WebGL scene with TTS | 3 | 3 | 4 | 36 | $0.03–0.05 | Yes |
| 14 | E. Nod or shake true/false | 3 | 3 | 4 | 36 | $0 | Yes |
| 16 | C. Point and learn (object, then micro-lesson) | 4 | 2 | 4 | 32 | ≈$0.005–0.02 per scan | Yes |
| 17 | L. Pronunciation coach (word-level only without a phoneme model) | 3 | 4 | 2 | 24 | Varies | Partly |
| 18 | Generative video clip (Wan, Kling, Veo) | 5 | 2 | 2 | 20 | $3–9 per 60 s | BYO key only |
| 18 | H. AR overlay on paper | 5 | 2 | 2 | 20 | $0 compute, high engineering cost | Hard |
| 18 | Cloned-voice narration ("your teacher's voice") | 5 | 2 | 2 | 20 | Sidecar unverified | Needs consent flow |

- **Suggested build order for Study Packs.**
  1. Snap to Pack (A) as the ingest path.
  2. Hands-up quiz (D) plus Body quiz (F) for the jaw-drop first ten seconds of a pack.
  3. Viva (I) as the deep-learning mode.
  4. Arena (R) for sharing in classrooms.
  5. Concept constellation (O) as the pack's home screen.
- Show your working (B) is the highest-value tutor feature, but it needs the confirm-transcription step to stay honest.
- **The common thread competitors lack:** answers given with the body, voice or handwriting, graded live, with video never leaving the device.
- **The competitor to watch:** Gemini Notebook (formerly NotebookLM) already covers podcasts, quizzes, flashcards, voice conversation and short videos, so text and audio formats alone will not differentiate.

### Gaps
- The scores are subjective and unvalidated. No user testing or learning-outcome data for these specific formats exists.
- I found no published retention or engagement data for camera-based quiz answering in production products.
