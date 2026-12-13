# Open-weight AI models for Singularity (December 2026): what fits an RTX 3080 (10 GB) and what fal and other marketplaces host

Scope: open-weight models, plus the hosted marketplaces that serve them. In-browser runtimes and proprietary APIs are covered by other researchers. Research date: 2026-12-14. Budget: about 17 tool calls.

Source quality. Primary sources checked: the Qwen3-TTS model card, the Chatterbox repo, the Depth Anything 3 repo, Mistral's Voxtral pages and model card, NVIDIA's Nemotron/Parakeet model cards, the ACE-Step 1.5 paper, the StreamDiffusionV2 repo and paper, the Moondream 3.1 model card, and the fal.ai pricing page. Many VRAM figures come only from secondary blog roundups, which disagree with each other. Those are marked "(secondary)".

---

## 1. Realtime speech: streaming STT, speech-to-speech / full duplex, low-latency TTS and voice cloning, music

### Takeaway
Open speech is now strong enough for a fully self-hosted voice loop on a 10 GB card.
- **STT:** NVIDIA Nemotron/Parakeet streaming (600M; a 120M version also detects end of turn) and Mistral Voxtral Realtime (Apache 2.0, sub-200 ms configurable).
- **TTS:** Qwen3-TTS (Apache 2.0, 0.6B/1.7B, 3-second clone, about 97 ms).

That trio could replace both the browser Web Speech API (which sends audio to Google) and F5-TTS. Chatterbox is now **retired/unmaintained** as of Aug 2026. Full-duplex open models (NVIDIA's NemotronLabs VoiceChat, AmphionLive, Moshi) exist, but they are research-grade.

### Cited Findings

**Streaming STT**
- **Nemotron streaming ASR (NVIDIA):** 600M parameters, English, cache-aware FastConformer-RNNT. The English checkpoint was first released 12 Mar 2026. A multilingual "Nemotron 3.5 ASR" (40 language-locales) followed in June 2026. Users can pick the latency/accuracy operating point at inference time without retraining. Licence: NVIDIA Open Model License — [HF model card](https://huggingface.co/nvidia/nemotron-speech-streaming-en-0.6b); [build.nvidia.com model card](https://build.nvidia.com/nvidia/nemotron-asr-streaming/modelcard)
- **NVIDIA's own voice-agent benchmark:** ASR latency 0.04 s single-stream, end-to-end 0.79 s. At 64 parallel streams, 0.067 s ASR and 1.0 s end to end. Measured on 3xH100, so this is not an RTX 3080 number — [NVIDIA FAQ](https://perspectives.nvidia.com/nemotron-speech/task/faq/asr-models-streaming-transcription-real-time-agent-response/)
- **Parakeet-Realtime-EOU-120m-v1:** a small English streaming model that also emits end-of-utterance. Latency 80–160 ms — [HF model card](https://huggingface.co/nvidia/parakeet_realtime_eou_120m-v1)
- **Licence wording is inconsistent across NVIDIA artifacts.** The HF card says NVIDIA Open Model License, while the NGC collection cites the "AI Foundation Models Community License" — [NGC](https://catalog.ngc.nvidia.com/orgs/nvidia/collections/nemotron-asr-streaming)
- **Voxtral Realtime (Mistral):** open weights under Apache 2.0. "Natively streaming", latency configurable down to sub-200 ms. At 480 ms it stays within 1–2% WER of Mistral's offline model — [Mistral on X](https://x.com/MistralAI/status/2019068828257333466); [Voxtral Realtime paper](https://arxiv.org/html/2602.11298v1)
- **Voxtral Transcribe 2:** Mistral's page lists a 2.4 s delay setting aimed at subtitling — [Mistral](https://mistral.ai/news/voxtral-transcribe-2/)
- **Kyutai STT:**
  - CC-BY-4.0 weights.
  - 1B English/French model with a 0.5 s delay.
  - 2.6B English-only model with a 2.5 s delay.
  - Source: [llmconfigurator (secondary)](https://llmconfigurator.com/en/blog/local-voice-models-2026)

**Full-duplex / speech-to-speech**
- **NemotronLabs VoiceChat (NVIDIA, Sep 2026 preprint):** an open full-duplex S2S model **with tool calling**. It pairs a 600M streaming encoder with a decoder-only LLM, and reports the lowest pause-handling takeover rates among the open-weight systems it evaluated — [arXiv 2609.21967](https://arxiv.org/html/2609.21967v1)
- **AmphionLive (Dec 2026 preprint):** an open full-duplex agent with Thinker–Talker variants at 1.7B, 4B and 9B. The authors claim the 9B narrows the gap with closed systems on turn-taking and tool use (self-reported) — [arXiv 2612.13684](https://arxiv.org/html/2612.13684)
- **DuplexCascade:** a cascaded streaming ASR→LLM→TTS pipeline that claims state-of-the-art turn-taking among open systems on Full-Duplex-Bench / VoiceBench — [arXiv 2603.09180](https://arxiv.org/html/2603.09180)
- **Kyutai Moshi:** listed as an Apache-2.0 7B full-duplex model by a community directory (informal source) — [GitHub directory](https://github.com/dhaulagani/powerful-realtime-voice-ai)

**TTS and voice cloning**
- **Qwen3-TTS (Alibaba):**
  - Apache-2.0, in 1.7B and 0.6B variants.
  - 10 languages: zh, en, ja, ko, de, fr, ru, pt, es, it.
  - "3-second rapid voice clone from user audio input".
  - Streaming, "end-to-end synthesis latency as low as 97ms".
  - Tech report Jan 2026.
  - Source: [HF model card](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base)
- **Qwen3-TTS reputation:** repeatedly named the strongest permissively licensed cloner in 2026 roundups — [Cekura](https://www.cekura.ai/blogs/open-source-tts); [vdf.ai](https://vdf.ai/blog/best-local-tts-models/)
- **Chatterbox (Resemble AI):**
  - Status: "As of August 2026, Chatterbox is retired research and is no longer maintained." MIT licence.
  - Variants:
    - Turbo: 350M, English, one-step decoder, paralinguistic tags like [laugh].
    - Nano: 110M, English, "3x faster than realtime on 8 CPU cores".
    - Multilingual V3: 500M, 23 languages.
    - Original: 500M, English.
  - Every output carries the Perth neural watermark.
  - Source: [GitHub](https://github.com/resemble-ai/chatterbox)
- **Cloning similarity.** A hands-on test of 11 open cloners found VoxCPM2 and IndexTTS-2.5 tied for highest similarity, followed closely by CosyVoice 3, OmniVoice and GLM-TTS. OmniVoice is CC BY-NC. Fish Audio's model is free for commercial use only under US$500k revenue — [terryl.in (secondary, single tester)](https://terryl.in/en/blog/open-source-tts-voice-cloning)
- **Kokoro-82M:** Apache 2.0 code and weights, 82M parameters, ships 54 fixed voices, **no cloning** — [Cekura](https://www.cekura.ai/blogs/open-source-tts); [micdrop](https://micdrop.dev/blog/top-open-source-text-to-speech-models)
- **VibeVoice Realtime (Microsoft):** labelled best for experimenting with streaming text input. I found no cloning benchmark — [micdrop](https://micdrop.dev/blog/top-open-source-text-to-speech-models)
- **Voxtral TTS (Mistral, Mar 2026):**
  - 4B parameters, 9 languages.
  - Weights are **CC BY-NC 4.0** (non-commercial), inherited from the reference-voice licence.
  - Mistral reports 70 ms model latency.
  - Sources: [HF model card](https://huggingface.co/mistralai/Voxtral-4B-TTS-2603); [Mistral](https://mistral.ai/news/voxtral-tts/)
- **Kyutai Pocket TTS:** 100M parameters, CC-BY-4.0. About 200 ms on two CPU cores, as measured by a third party — [llmconfigurator](https://llmconfigurator.com/en/blog/local-voice-models-2026)

**Music**
- **ACE-Step 1.5:**
  - Speed: under 2 s per full song on an A100 and under 10 s on an RTX 3090.
  - Memory: runs locally in under 4 GB VRAM.
  - Supports LoRA training from a few songs.
  - Sources: [ACE-Step 1.5 paper](https://arxiv.org/abs/2602.00744); [Medium comparison](https://medium.com/@aitoolscan/ace-step-1-5-vs-heartmula-the-state-of-local-ai-music-generation-in-2026-c37cb86351bf)
- **ACE-Step 1.5 XL** variants need about 12 GB with offloading (secondary) — [Medium](https://medium.com/@aitoolscan/ace-step-1-5-vs-heartmula-the-state-of-local-ai-music-generation-in-2026-c37cb86351bf)
- **ACE-Step licence:** listed as MIT with commercial use of outputs allowed by one source, and as Apache 2.0 (likely v1) by another. Verify in the repo — [soundgen.ai](https://soundgen.ai/ai-music-models); [Spheron](https://www.spheron.network/blog/deploy-open-source-ai-music-generation-gpu-cloud-2026/)
- **HeartMuLa:** 3B, Apache 2.0, official recommendation 16 GB+ VRAM — [HeartMuLa paper](https://arxiv.org/pdf/2601.10547); [Medium](https://medium.com/@aitoolscan/ace-step-1-5-vs-heartmula-the-state-of-local-ai-music-generation-in-2026-c37cb86351bf)
- **YuE:**
  - v1: Apache 2.0, at least 16 GB at fp16.
  - YuE2: 24 GB VRAM and **CC BY-NC 4.0** (companies need a licence).
  - Sources: [Spheron](https://www.spheron.network/blog/deploy-open-source-ai-music-generation-gpu-cloud-2026/); [it-jim](https://www.it-jim.com/blog/best-open-source-ai-music-generator/)
- **fal pricing:**
  - ACE-Step prompt-to-audio $0.0002/s.
  - Chatterbox TTS $0.025/1k chars; Chatterbox speech-to-speech $0.015/min.
  - Kokoro $0.02/1k chars.
  - Index TTS 2.0 $0.002/s.
  - Source: [fal pricing](https://fal.ai/pricing)

### Inferences
- **Self-hosted voice loop on the 3080.** Parakeet-EOU-120m (or Nemotron 0.6B) plus a small LLM plus Qwen3-TTS-0.6B should all fit in 10 GB together. That gives a fully self-hosted "talk to it" loop with turn detection, and it removes the Google dependency the AGENTS.md notes for Web Speech. This is an estimate from parameter counts, not measured.
- **Replacing F5-TTS.** Qwen3-TTS is the natural replacement or companion for F5-TTS in `services/gpu`. It is Apache 2.0, streams at about 100 ms, covers 10 languages, and its 3 s clone fits the existing live-consent flow, since the consent line is longer than 3 s. Live Translator could then speak translations in the user's own voice, still gated by consent.
- **Do not build on Chatterbox.** It is unmaintained, and fal still hosts it. Its Perth watermark is an idea worth copying, though: watermark every cloned output.
- **Music on the 3080.** ACE-Step 1.5 is the only music model that comfortably fits 10 GB and is fast: under 10 s per song on a 3090 suggests roughly 10–15 s on a 3080. It could add "make a song from my workout or speech" features. On fal it costs about $0.04 for a 3-minute track.
- **Avoid non-commercial weights for share links:** Voxtral TTS, OmniVoice, YuE2 and the Kyutai CC-BY models (attribution only, which is fine).

### Gaps
- **Unmeasured on 10 GB / Ampere:** I found no RTX 3080-specific latency numbers for Qwen3-TTS, Nemotron ASR or Voxtral Realtime.
- **Not looked up:**
  - Voxtral Realtime parameter count and VRAM.
  - Kyutai Unmute: status, licence and latency.
  - Sesame CSM, Orpheus, Dia, Higgs Audio and the F5-TTS successors.
  - VoxCPM2, IndexTTS-2.5 and CosyVoice 3 licences and VRAM.
- **Whisper:** the status of Whisper variants (large-v3-turbo, distil) relative to these models was not re-checked. Background knowledge says they are superseded for streaming by Parakeet/Voxtral; unverified.
- **Pricing:** I found no Replicate, Together or HF Inference Providers prices for speech.

---

## 2. Image: fast generation, editing, realtime img2img

### Takeaway
Two families fit 10 GB with headroom.
- **FLUX.2 [klein] 4B:** Apache 2.0, does generation plus editing and multi-reference.
- **Z-Image Turbo:** Apache 2.0, though its VRAM figures conflict.

Qwen-Image and Qwen-Image-Edit (20B) and FLUX.2 [dev] (32B) need 24 GB or more, or heavy quantization. They are cheap on fal: $0.005–0.012 per megapixel. Realtime img2img now means **StreamDiffusionV2** (Apache 2.0, MLSys 2026 Best Paper). Its published speeds are on 4×RTX 4090, not a single consumer card.

### Cited Findings
- **Licence split in 2026:**
  - Apache 2.0: FLUX.2 [klein] 4B, Qwen-Image and Z-Image Turbo.
  - Non-commercial: FLUX.2 [klein] 9B and FLUX.2 [dev].
  - The newest Qwen release is described as research/non-commercial ("Qwen-Image-2.1", reportedly Sep/Oct 2026, which I could not verify).
  - Sources: [effoma survey](https://effoma.com/blog/open-weights-image-generation-licenses-2026/); [botmonster](https://botmonster.com/ai/best-local-image-generation-models-2026/)
- **FLUX.2 [klein] 4B VRAM:** about 13 GB per Black Forest Labs. A secondary source reports 8.4 GB. It supports editing and multi-reference input — [vdf.ai](https://vdf.ai/blog/best-local-image-generation-models/); [thundercompute](https://www.thundercompute.com/blog/best-open-source-image-generation-models)
- **Z-Image Turbo:** commonly cited at about 16 GB, with one uncorroborated claim of 8 GB — [botmonster](https://botmonster.com/ai/best-local-image-generation-models-2026/)
- **Qwen-Image (20B):** about 24 GB at FP8/BF16, about 16 GB at FP8 with offload in one source, and 3 GB with 4-bit plus CPU offload (optimistic) — [botmonster](https://botmonster.com/ai/best-local-image-generation-models-2026/); [vdf.ai](https://vdf.ai/blog/best-local-image-generation-models/)
- **Qwen-Image-Edit 2511** is called the best open editing model by one source. I found no VRAM figure — [sevenlabs](https://www.sevenlabs.site/blogs/open-source-image-generation-models-2026)
- **FLUX.2 [dev] (32B):** about 24–32 GB at fp8. Best prompt adherence and heaviest — [thundercompute](https://www.thundercompute.com/blog/best-open-source-image-generation-models)
- **fal per-call prices:**
  - FLUX.2 Flash and Flash Edit: $0.005/MP.
  - FLUX.2 and FLUX.2 Edit: $0.012/MP.
  - Z-Image Turbo: $0.005/MP.
  - FLUX.1 [schnell]: $0.003/MP.
  - FLUX.1 [dev]: $0.025/MP.
  - Sana: $0.001/MP.
  - SeedVR2 upscale: $0.001/MP.
  - BiRefNet v2 background removal: listed at $0 per compute-second.
  - Bria RMBG 2.0: $0.018 per generation.
  - "Flux 3 Image" edit: $0.048/image (a proprietary BFL tier; whether its weights are open is unknown).
  - Source: [fal pricing](https://fal.ai/pricing)
- **StreamDiffusionV2:**
  - Licence and status: open source under Apache-2.0, on PyPI since Mar 2026, MLSys 2026 Best Paper.
  - 4×RTX 4090: about 16 FPS at 480p and 24 FPS at 512×512.
  - 4×H100: 58–64 FPS (14B / 1.3B).
  - Single RTX 4090: "20+ FPS" appears only on an awesome-list and is unverified.
  - Sources: [GitHub](https://github.com/chenfengxu714/StreamDiffusionV2); [MLSys paper](https://proceedings.mlsys.org/paper_files/paper/2026/file/698cfaf72a208aef2e78bcac55b74328-Paper-Conference.pdf); [HF checkpoint](https://huggingface.co/jerryfeng/StreamDiffusionV2); [awesome-realtime-video-generation](https://github.com/yepicaiaaron/awesome-realtime-video-generation)

### Inferences
- **What `services/gpu` should run.** On a 3080, FLUX.2 [klein] 4B, quantized (fp8/nf4) to fit under 10 GB, is the best single image model for the sidecar. One model covers text-to-image, instruction edit and multi-reference ("put me in this scene") under a permissive licence.
- **Background removal.** BiRefNet is effectively free on fal and small enough to self-host. It enables "lift yourself out of the frame" effects server-side, complementing MediaPipe's segmenter.
- **Realtime "camera → restyle".** A single 3080 will likely get only low single-digit FPS from StreamDiffusionV2, a guess scaled from the 4×4090 figures. Treat a live restyle as a "taste" feature with a small resolution and the 1.3B model, or route it to cloud GPUs.

### Gaps
- **Unconfirmed releases:** I could not confirm whether "FLUX 3", "Qwen-Image-2.x" or "Z-Image" base or edit variants with open weights shipped in H2 2026. fal lists FLUX 3 endpoints, but their weight status is unknown.
- **Not searched:**
  - Measured 3080 speeds (s/image) for any of these models.
  - Relighting models (IC-Light successors), dedicated inpainting models, HiDream and SDXL-Lightning status.
  - Replicate, Together and HF prices.

---

## 3. Video: generation, talking-head / lip-sync, editing

### Takeaway
Open video generation (Wan 2.2, HunyuanVideo 1.5, LTX-2) mostly needs 14–24 GB even with offloading. LTX-2 is the only one with synchronized audio. Running these on a 3080 means offloading and short, low-resolution clips, so hosted is the realistic path. Wan 3.0 appears on fal at $0.05/s, but whether its weights are open is unverified.

Portrait animation is where the 3080 shines:
- LivePortrait: about 4.5 GB, MIT.
- MuseTalk: realtime, 256×256 face.
- LatentSync 1.5: about 8 GB.

### Cited Findings
- **HunyuanVideo 1.5:** about 14 GB minimum with FP8 and CPU offload — [willitrunai](https://willitrunai.com/blog/video-generation-gpu-guide-2026); [thundercompute](https://www.thundercompute.com/blog/best-open-source-ai-video-generation-models)
- **Wan 2.2:**
  - 5B TI2V: 720p/24 fps on a single consumer GPU, with a 24 GB minimum listed.
  - 14B A14B: the card recommends 80 GB.
  - GGUF quantizations reportedly run 14B at 480p on about 6 GB (older guide).
  - Sources: [thundercompute](https://www.thundercompute.com/blog/best-open-source-ai-video-generation-models); [videodubber](https://videodubber.ai/blogs/best-opensource-ai-video-generator-2026/)
- **LTX-2 / 2.5 (Lightricks):**
  - Synchronized audio and video, up to 4K.
  - VRAM claims conflict: 32 GB in one source, 12 GB+ in another, the latter probably with the distilled fp8/NVFP4 checkpoints plus CPU offload.
  - Sources: [ltx.io (vendor)](https://ltx.io/blog/best-open-source-video-generation-models); [Wikipedia](https://en.wikipedia.org/wiki/LTX-2); [willitrunai](https://willitrunai.com/blog/video-generation-gpu-guide-2026)
- **CogVideoX-2B:** about 4 GB with diffusers optimizations, the lowest floor — [willitrunai](https://willitrunai.com/blog/video-generation-gpu-guide-2026)
- **fal video prices:**
  - Wan 3.0 / Wan 3.0 Prime i2v and reference-to-video: $0.05/s.
  - VEED video background removal: $0.008 per 30 frames.
  - FILM frame interpolation: $0.0013/s.
  - Most other listed video endpoints are proprietary (Kling, Veo, Seedance, MiniMax), which is out of scope.
  - Source: [fal pricing](https://fal.ai/pricing)
- **Lip-sync and portrait animation:**
  - LivePortrait (photo plus driving video, not audio-driven): about 4.5 GB on an RTX 3060, MIT.
  - LatentSync: 8 GB for v1.5 and 18 GB for v1.6 (512×512, offline quality).
  - MuseTalk: the realtime-avatar pick, 256×256 face region.
  - InfiniteTalk: Apache 2.0, lips, head and body, with low-VRAM/int8 modes. A 24 GB GPU is recommended for Hallo2, Ditto and InfiniteTalk.
  - Sources: [sadtalker.ai roundup (vendor-adjacent)](https://sadtalker.ai/open-source-lip-sync-models); [ltx.io roundup](https://ltx.io/blog/open-source-lip-sync-models)
- **2026 research on realtime streaming talking heads:** Avatar Forcing, Decoupled Self-Forcing Distillation, EfficientSync and ComplexSync. No VRAM figures were found — [Avatar Forcing](https://arxiv.org/pdf/2601.00664); [Self-Forcing](https://arxiv.org/pdf/2609.10317); [EfficientSync](https://arxiv.org/pdf/2608.18832); [ComplexSync](https://arxiv.org/pdf/2609.29225)

### Inferences
- **LivePortrait fits the camera product best.** At about 4.5 GB and MIT, the visitor's own webcam face can drive any portrait ("make the Mona Lisa / your photo copy you") on the owner's 3080. It needs no voice or likeness of anyone else's consent, beyond the source photo.
- **A "speaking avatar" for Speaking Coach / Live Translator.** Qwen3-TTS (cloned voice, consented) plus MuseTalk or LatentSync 1.5 fits 10 GB. Likeness misuse is the same consent problem as voice. The existing live-recorded, client-bound guardrail should extend to faces.
- **Text/image-to-video share links.** These should route to fal. On a 3080 even HunyuanVideo 1.5 needs offload and minutes per clip.

### Gaps
- **Not checked:**
  - Wan 2.5/2.6/3.0 open-weight status.
  - Mochi/CogVideoX supersession.
  - Video editing models (e.g. Wan VACE, Lucy Edit).
  - Sonic and Hallo3 licences.
  - Exact fal prices for open lip-sync endpoints (LatentSync, MuseTalk, LivePortrait).
  - Replicate prices.
- **Unverified VRAM.** Primary-source READMEs were not fetched for LatentSync, InfiniteTalk or MuseTalk.

---

## 4. 3D and spatial: image-to-3D, splats, depth, novel view

### Takeaway
Depth Anything 3 (DA3) is the key spatial model. One model does depth, camera pose, multi-view geometry and (Giant variants) Gaussian splats, but **only the Small, Base, Metric-Large and Mono-Large variants are Apache 2.0**; Large, Giant and Nested are CC BY-NC.

Image-to-3D is led by TRELLIS.2-4B (MIT, about 16–24 GB) and Hunyuan3D 2.1/3.x (Tencent Community License). Both are cheap on fal: TRELLIS.2 at $0.05, Hunyuan3D v3.1 at $0.02. Meta's SAM 3 also has 3D-object and 3D-body endpoints on fal at $0.02.

### Cited Findings
- **Depth Anything 3 licences and capabilities:**
  - Apache 2.0:
    - DA3-SMALL (0.08B) and DA3-BASE (0.12B): relative depth, pose estimation, pose conditioning.
    - DA3METRIC-LARGE (0.35B): metric depth plus sky segmentation.
    - DA3MONO-LARGE (0.35B).
  - CC BY-NC 4.0:
    - DA3-LARGE (0.35B).
    - DA3-GIANT (1.15B), which adds Gaussian splats.
    - DA3NESTED-GIANT-LARGE (1.40B): everything, including metric depth and splats.
  - Models released 14 Nov 2025. DA3-Streaming released 11 Dec 2025. The `-1.1` retrained checkpoints supersede the originals.
  - Source: [GitHub](https://github.com/ByteDance-Seed/Depth-Anything-3)
- **TRELLIS.2 (Microsoft):** 4B, single image to a complete 3D asset. MIT code and weights. 24 GB minimum per a hands-on write-up, 16 GB+ per another blog — [Medium](https://medium.com/@ammanakhtar8/one-image-in-3d-out-free-open-source-i-ran-trellis-2-3f7f5ed8e96c); [cmarix](https://www.cmarix.com/blog/top-open-source-ai-models-for-3d-image-generation/)
- **Hunyuan3D 2.1:** PBR materials. Weights under the Tencent Community License, more restrictive than MIT. A Hunyuan3D 3.1 release is cited for 2026 — [Hunyuan3D 2.1 paper](https://arxiv.org/pdf/2506.15442); [image-to-3dlab](https://github.com/Bingeljell/image-to-3dlab)
- **AssetFurnace (Oct 2026):** an Apache-2.0 open pipeline chaining Pixal3D, TRELLIS.2, Hunyuan3D and SF3D with auto-rig and 21 animations. It runs locally on NVIDIA or Apple Silicon — [GitHub](https://github.com/Bingeljell/image-to-3dlab); [Pixal3D paper](https://arxiv.org/pdf/2605.10922)
- **fal 3D prices:**
  - Trellis: $0.02/generation. Trellis 2: $0.05/unit.
  - Hunyuan3D v3 and v3.1 Rapid/Pro: $0.02/unit. Hunyuan3D v2 multi-view: $0.16.
  - SAM 3 3d-objects: $0.02/unit. SAM 3 3d-body: $0.02/unit.
  - Hunyuan Motion [1B]: $0.08/generation.
  - Source: [fal pricing](https://fal.ai/pricing)

### Inferences
- **Self-hosted depth.** DA3-Small/Base (under 0.12B, Apache) runs comfortably on the 3080, or even in-browser. It can give the WebGL scene real metric-ish depth and camera pose from the webcam: occlusion, parallax and "walk around your room" effects. Splats from phone video need DA3-Giant (non-commercial) or another tool.
- **Image-to-3D share links.** "Snap an object → spinning 3D model in the scene" is best routed to fal (TRELLIS.2 at $0.05) because TRELLIS.2 likely exceeds 10 GB. SF3D or Hunyuan3D-mini-class models may fit locally (unverified).

### Gaps
- **Not checked:**
  - SF3D and SPAR3D current status and VRAM.
  - SAM 3D Objects/Body weights and licence (only the fal endpoints were found).
  - Depth Pro, and dedicated phone-video-to-Gaussian-splat pipelines.
  - Novel-view models.
- **VRAM:** TRELLIS.2 VRAM with low-VRAM modes is unverified.

---

## 5. Vision understanding: VLMs, segmentation, OCR, pose

### Takeaway
- **VLMs for a 10 GB card:** Qwen3-VL (Apache 2.0; 8B is ungated), Gemma 4 E4B/12B, Ministral 3 8B and Moondream 3.1 (9B total / 2B active MoE).
- **Segmentation:** SAM 3 (text-prompted "segment anything with concepts", under Meta's custom SAM License allowing commercial use with restrictions). On fal it costs $0.005/image.

### Cited Findings
- **Qwen3-VL:** all checkpoints are tagged Apache 2.0. The flagship 235B-A22B was released 23 Sep 2025, and Qwen3-VL-8B-Instruct is ungated — [Kanaries](https://docs.kanaries.net/articles/qwen3-vl); [Wikipedia: Qwen](https://en.wikipedia.org/wiki/Qwen)
- **Moondream 3.1:**
  - Architecture: 9B total / 2B active MoE.
  - Licence: the Moondream License, which allows commercial run, fine-tune and redistribute, but **not** offering general-purpose Moondream inference as a hosted service.
  - Release date: the model card lists 2026-07-07.
  - fal's "MoonDreamNext Detection" costs $0.0011/s.
  - Sources: [model card](https://moondream.ai/models/moondream_3-1_9B_A2B); [blog](https://moondream.ai/blog/moondream-3-1-beyond-benchmarks); [fal pricing](https://fal.ai/pricing)
- **SAM 3:** Meta's custom SAM License (updated 19 Nov 2025), which permits commercial use with restrictions and is not OSI-standard. Source is a third-party explainer site, so verify against Meta — [sam3ai.com](https://sam3ai.com/license/). fal SAM 3 image: $0.005/unit — [fal pricing](https://fal.ai/pricing)
- **Vision-capable small models for modest hardware:** Gemma 4 E4B and Ministral 3 8B, the latter fitting 12 GB at FP8 per Mistral — [vdf.ai](https://vdf.ai/blog/best-local-llm-for-agents-tool-calling/); [binmage](https://www.binmage.com/best-local-llm/)

### Inferences
- **Moondream's hosted-service restriction.** It matters if Singularity's public server would expose Moondream as a generic endpoint. A feature-specific use (e.g. "describe what the camera sees" inside a node) is arguably fine, but check the licence.
- **SAM 3 and Desk Guardian.** SAM 3's text-prompted segmentation ("track my coffee cup", "highlight every book") is a jaw-drop server node. Desk Guardian could use a VLM such as Qwen3-VL-8B (4-bit about 6 GB) for occasional "what is on my desk" scene checks at low frame rates via `latestWins()`.

### Gaps
- **Not researched:**
  - OCR and document models (e.g. dots.ocr, olmOCR, PaddleOCR-VL, DeepSeek-OCR).
  - Pose, body and hand models beyond MediaPipe (e.g. RTMPose, Sapiens, SAM 3D Body weights).
  - SmolVLM status.
- **Quality:** I found no measured 3080 tokens-per-second for the VLMs, and no LMArena vision ranking.

---

## 6. Small open LLMs for an agent on 10 GB, with tool calling

### Takeaway
**Qwen3.5-9B** (and 4B) is the most consistent recommendation for tool calling at 8–12 GB. **Gemma 4 12B / E4B** is the pick when vision or audio input is needed. **Ministral 3 8B** is a vision plus function-calling alternative.

### Cited Findings
- **Qwen3.5:**
  - 9B: "strongest choice that fits an 8 GB card", Qwen-reported BFCL-V4 66.1.
  - 4B: TAU2-Bench 79.9 at under 3 GB as a 4-bit file.
  - Sources: [vdf.ai agents](https://vdf.ai/blog/best-local-llm-for-agents-tool-calling/); [binmage](https://www.binmage.com/best-local-llm/)
- **Qwen vs Gemma at 12–16 GB:** Gemma 4 12B adds audio and "holds long tool chains better", while Qwen 3.5 9B codes better. The sources disagree on whether Gemma 4 12B fits 8 GB at 4-bit (7–8 GB with little context left) — [betterclaw](https://www.betterclaw.io/blog/gemma-4-vs-qwen-3-5); [agentpedia](https://agentpedia.codes/blog/best-local-llm-for-coding-by-vram-2026)
- **Newer Qwen versions:** later Qwen 3.6 and 3.8 releases are referenced in comparisons — [betterclaw](https://www.betterclaw.io/blog/gemma-4-vs-qwen-3-5)

### Inferences
- **A local agent fallback when no Claude key is present.** A 4-bit Qwen3.5-9B (about 6 GB) leaves about 4 GB on the 3080 for STT and TTS. The same card cannot also hold an image model, so the sidecar needs model swapping or a queue. The owner's Claude default stays primary; a local model mainly helps keyless share links.

### Gaps
- **Not checked:**
  - Qwen 3.6/3.8 small-size cards.
  - gpt-oss-20b fit on 10 GB (one source pairs it with 16 GB).
  - Exact Gemma 4 licence terms (Gemma licence vs Apache).
  - Together and HF Inference Providers per-token prices.
- **Benchmarks are vendor-reported.**

---

## 7. Cross-cutting: RTX 3080 fit, hosted prices, licence constraints

### Takeaway
Comfortable on a 10 GB 3080:
- All the speech models (ASR 0.12–0.6B; Qwen3-TTS 0.6/1.7B; Kokoro).
- ACE-Step 1.5 (under 4 GB).
- LivePortrait (about 4.5 GB), LatentSync 1.5 (about 8 GB), MuseTalk.
- DA3 Small/Base/Metric.
- FLUX.2 klein 4B (quantized).
- 4–9B LLMs and VLMs at 4-bit.

Video generation, TRELLIS.2, Qwen-Image and FLUX.2 [dev] should go through fal, where open models cost cents per call. Licence traps:
- **Non-commercial:** DA3 Large/Giant, Voxtral TTS, YuE2, FLUX.2 klein 9B and dev, OmniVoice.
- **Custom:** Moondream (no hosted-service resale), SAM License, Tencent Hunyuan licence, NVIDIA Open Model License.

### Cited Findings
- **Representative fal prices for open models:**
  - Images: Z-Image Turbo $0.005/MP; FLUX.2 $0.012/MP; FLUX.1 schnell $0.003/MP.
  - Audio: ACE-Step $0.0002/s; Kokoro $0.02/1k chars; Chatterbox $0.025/1k chars.
  - Vision: SAM 3 $0.005/image.
  - 3D: TRELLIS.2 $0.05; Hunyuan3D v3.1 $0.02.
  - Source: [fal pricing](https://fal.ai/pricing)
- **Watermarking precedent:** Chatterbox embeds a Perth watermark in all outputs — [GitHub](https://github.com/resemble-ai/chatterbox)
- **Voice-reference licence inheritance:** Voxtral TTS's non-commercial licence is inherited from its reference voices — [HF](https://huggingface.co/mistralai/Voxtral-4B-TTS-2603)

### Inferences
- **The 10 GB budget forces one model at a time.** The sidecar should likely grow a model-swap or LRU loader. Today F5-TTS plus diffusers already compete for VRAM, and adding ASR, LLM and portrait models makes this mandatory.
- **Open-model hosted prices are low enough** (often under $0.01–0.05 per call) for visitors' own fal keys to cover them. This fits the "bring your own key" design.

### Gaps
- **Pricing:** I did not fetch Replicate, Together or HF Inference Providers pricing pages, so their per-call prices are unknown here.
- **Rankings:** I did not consult the Artificial Analysis or LMArena leaderboards. Tool-call budget was reached.
- **No measured 3080 speeds.** All speed figures are from other GPUs or vendor claims.
