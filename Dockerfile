# Singularity app: Hono API + built Vite app (/app) + Next.js landing, served on one port.
FROM node:22-bookworm-slim AS build
RUN corepack enable
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm build

FROM node:22-bookworm-slim
RUN corepack enable
WORKDIR /repo
COPY --from=build /repo /repo
ENV NODE_ENV=production \
    PORT=8787 \
    LANDING_URL=http://127.0.0.1:3000 \
    API_URL=http://127.0.0.1:8787 \
    DATABASE_PATH=/data/singularity.db
VOLUME /data
EXPOSE 8787
CMD ["pnpm", "start"]
