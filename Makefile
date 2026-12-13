# Singularity — common commands. Run `make` to list them.
SHELL := /bin/bash
.DEFAULT_GOAL := help

.PHONY: help install env dev app gpu gpu-setup bench build prod start test typecheck check db-migration db-studio db-backup docker docker-gpu clean

help: ## List commands
	@awk 'BEGIN {FS = ":.*## "} /^[a-zA-Z_-]+:.*## / {printf "  \033[36mmake %-11s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: env ## Install JS dependencies (pnpm)
	pnpm install

env: ## Create .env from .env.example if it doesn't exist
	@test -f .env || (cp .env.example .env && echo "created .env — add FAL_KEY / ANTHROPIC_API_KEY if you have them")

dev: install ## Run everything for development: app :5173/app, landing :3000, API :8787
	pnpm dev

app: install ## Run only the app + API (skip the Next.js landing)
	pnpm dev:app

gpu-setup: ## Install the local GPU sidecar (~12 GB: torch + model weights on first use)
	cd services/gpu && uv sync

gpu: ## Run the local GPU sidecar on :8188 (SDXL-Turbo, F5-TTS, Whisper)
	pnpm gpu

bench: ## Time image gen, STT and voice against a running GPU sidecar
	cd services/gpu && uv run python bench.py

build: install ## Production build (Vite app + Next.js landing)
	pnpm build

prod: build start ## Build, then serve everything on one port (:8787)

start: ## Serve an existing build on one port (:8787)
	pnpm start

test: ## Run all tests
	pnpm test

typecheck: ## Typecheck every package
	pnpm typecheck

check: test typecheck ## Tests + typecheck

db-migration: ## Generate a SQL migration from changes to apps/server/src/schema.ts (applied on next start)
	pnpm --filter @singularity/server db:generate

db-studio: ## Browse the SQLite database in drizzle studio
	pnpm --filter @singularity/server db:studio

db-backup: ## Snapshot the dev database to data/backup-<timestamp>.db
	@mkdir -p data && sqlite3 apps/server/data/singularity.db ".backup data/backup-$$(date +%Y%m%d-%H%M%S).db" && ls -t data/backup-*.db | head -1

docker: ## Run in Docker (cloud providers via keys) on :8787
	docker compose up --build

docker-gpu: ## Run in Docker with the GPU sidecar (needs NVIDIA Container Toolkit)
	docker compose --profile gpu up --build

clean: ## Remove build output (keeps node_modules and data/)
	rm -rf apps/web/dist apps/landing/.next
