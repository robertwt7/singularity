# Local model sidecar. Needs an NVIDIA GPU + the NVIDIA Container Toolkit on the host.
FROM ghcr.io/astral-sh/uv:python3.11-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg libsndfile1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen
COPY app.py bench.py ./
ENV HF_HOME=/models
EXPOSE 8188
CMD ["uv", "run", "uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8188"]
