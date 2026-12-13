"""
Singularity GPU sidecar.

Runs the heavy open models locally so the Node server can call them over HTTP:
  POST /image  SDXL-Turbo (img2img or txt2img) with the tiny TAESD-XL decoder, ~60-120 ms/frame at 512px on an RTX 3080
  POST /stt    faster-whisper
  POST /speak  F5-TTS zero-shot voice cloning from a short reference clip
Models load lazily on first use, so you only pay VRAM for what your rituals use.
"""

from __future__ import annotations

import io
import math
import os
import tempfile
import threading
import time

import torch
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from PIL import Image

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
DTYPE = torch.float16 if DEVICE == "cuda" else torch.float32
WHISPER_SIZE = os.environ.get("WHISPER_MODEL", "small")

app = FastAPI(title="singularity-gpu")
_gpu = threading.Lock()  # one GPU job at a time keeps latency predictable
_models: dict[str, object] = {}
_prompt_cache: dict[str, tuple[torch.Tensor, torch.Tensor]] = {}


def _image_pipes():
    if "img2img" not in _models:
        from diffusers import AutoencoderTiny, AutoPipelineForImage2Image, AutoPipelineForText2Image

        pipe = AutoPipelineForImage2Image.from_pretrained("stabilityai/sdxl-turbo", torch_dtype=DTYPE, variant="fp16" if DTYPE == torch.float16 else None)
        pipe.vae = AutoencoderTiny.from_pretrained("madebyollin/taesdxl", torch_dtype=DTYPE)
        pipe.to(DEVICE)
        pipe.set_progress_bar_config(disable=True)
        _models["img2img"] = pipe
        _models["txt2img"] = AutoPipelineForText2Image.from_pipe(pipe)
    return _models["img2img"], _models["txt2img"]


def _embeds(pipe, prompt: str):
    """Encoding the prompt is a noticeable share of a 1-step frame; cache it per prompt."""
    hit = _prompt_cache.get(prompt)
    if hit is None:
        pe, _, ppe, _ = pipe.encode_prompt(prompt=prompt, device=DEVICE, num_images_per_prompt=1, do_classifier_free_guidance=False)
        if len(_prompt_cache) > 64:
            _prompt_cache.clear()
        hit = _prompt_cache[prompt] = (pe, ppe)
    return hit


def _whisper():
    if "whisper" not in _models:
        from faster_whisper import WhisperModel

        _models["whisper"] = WhisperModel(WHISPER_SIZE, device=DEVICE, compute_type="float16" if DEVICE == "cuda" else "int8")
    return _models["whisper"]


def _f5():
    if "f5" not in _models:
        from f5_tts.api import F5TTS

        _models["f5"] = F5TTS(device=DEVICE)
    return _models["f5"]


@app.get("/health")
def health():
    return {"ok": True, "device": DEVICE, "loaded": sorted(_models.keys())}


@app.post("/image")
async def image(
    prompt: str = Form(""),
    strength: float = Form(0.5),
    steps: int = Form(2),
    size: int = Form(512),
    seed: int | None = Form(None),
    image: UploadFile | None = File(None),
):
    size = max(256, min(1024, size // 64 * 64))
    data = await image.read() if image else None
    with _gpu:
        img2img, txt2img = _image_pipes()
        gen = torch.Generator(device=DEVICE).manual_seed(seed) if seed is not None else None
        pe, ppe = _embeds(img2img, prompt or "a dream")
        if data:
            src = Image.open(io.BytesIO(data)).convert("RGB").resize((size, size))
            strength = max(0.05, min(1.0, strength))
            # SDXL-Turbo runs int(steps * strength) denoising steps; keep that at least 1.
            steps = max(steps, math.ceil(1 / strength))
            out = img2img(image=src, prompt_embeds=pe, pooled_prompt_embeds=ppe, strength=strength, num_inference_steps=steps, guidance_scale=0.0, generator=gen).images[0]
        else:
            out = txt2img(prompt_embeds=pe, pooled_prompt_embeds=ppe, num_inference_steps=max(1, steps), guidance_scale=0.0, width=size, height=size, generator=gen).images[0]
    buf = io.BytesIO()
    out.save(buf, format="JPEG", quality=85)
    return Response(buf.getvalue(), media_type="image/jpeg")


@app.post("/stt")
async def stt(audio: UploadFile = File(...)):
    data = await audio.read()
    if not data:
        raise HTTPException(400, "empty audio")
    with _gpu:
        segments, _ = _whisper().transcribe(io.BytesIO(data), vad_filter=True, beam_size=1)
        text = " ".join(s.text.strip() for s in segments).strip()
    return {"text": text}


@app.post("/speak")
async def speak(text: str = Form(...), ref_text: str = Form(...), ref_audio: UploadFile = File(...)):
    import soundfile as sf

    data = await ref_audio.read()
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as ref:
        ref.write(data)
        ref_path = ref.name
    try:
        with _gpu:
            wav, sr, _ = _f5().infer(ref_file=ref_path, ref_text=ref_text, gen_text=text[:600], show_info=lambda *a, **k: None)
    finally:
        os.unlink(ref_path)
    buf = io.BytesIO()
    sf.write(buf, wav, sr, format="WAV")
    return Response(buf.getvalue(), media_type="audio/wav")


@app.on_event("startup")
def warm():
    if os.environ.get("WARM_IMAGE") == "1":
        t = time.time()
        _image_pipes()
        print(f"[gpu] image pipeline warm in {time.time() - t:.1f}s")
