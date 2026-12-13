"""Smoke test + timings against a running sidecar: `uv run python bench.py`."""

import io
import math
import struct
import time
import urllib.request
import uuid

URL = "http://127.0.0.1:8188"


def post(path: str, fields: dict, files: dict) -> bytes:
    boundary = uuid.uuid4().hex
    body = io.BytesIO()
    for k, v in fields.items():
        body.write(f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
    for k, (name, data, ctype) in files.items():
        body.write(f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"; filename="{name}"\r\nContent-Type: {ctype}\r\n\r\n'.encode())
        body.write(data + b"\r\n")
    body.write(f"--{boundary}--\r\n".encode())
    req = urllib.request.Request(URL + path, data=body.getvalue(), headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})
    return urllib.request.urlopen(req, timeout=600).read()


def tone_wav(seconds=4.0, rate=24000) -> bytes:
    n = int(seconds * rate)
    frames = b"".join(struct.pack("<h", int(8000 * math.sin(2 * math.pi * 220 * i / rate))) for i in range(n))
    return b"RIFF" + struct.pack("<I", 36 + len(frames)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, rate, rate * 2, 2, 16) + b"data" + struct.pack("<I", len(frames)) + frames


def timed(label, fn, runs=1):
    fn()  # warm-up (model load)
    t = time.time()
    for _ in range(runs):
        out = fn()
    print(f"{label}: {(time.time() - t) / runs * 1000:.0f} ms ({len(out)} bytes)")


if __name__ == "__main__":
    from PIL import Image

    frame = io.BytesIO()
    Image.new("RGB", (512, 512), (40, 80, 160)).save(frame, format="JPEG")
    timed("img2img 512px", lambda: post("/image", {"prompt": "a neon jungle", "strength": "0.5", "steps": "2", "size": "512"}, {"image": ("f.jpg", frame.getvalue(), "image/jpeg")}), runs=10)
    wav = tone_wav()
    timed("stt", lambda: post("/stt", {}, {"audio": ("a.wav", wav, "audio/wav")}))
    timed("speak", lambda: post("/speak", {"text": "Hello from the other side of the mirror.", "ref_text": "This is a test tone."}, {"ref_audio": ("r.wav", wav, "audio/wav")}))
