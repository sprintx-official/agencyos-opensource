FROM node:22.23.4-slim AS base
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
# ── Install & Build ──────────────────────────────────────
FROM base AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ ca-certificates openssl && rm -rf /var/lib/apt/lists/*
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/types/ packages/types/
COPY packages/validation/ packages/validation/
COPY apps/api/ apps/api/
RUN NODE_ENV=development pnpm install --frozen-lockfile
RUN cd packages/types && npx tsc && cd ../validation && npx tsc
RUN cd apps/api && npx prisma generate
RUN cd apps/api && NODE_OPTIONS=--max-old-space-size=4096 npx tsc
# ── Production ──────────────────────────────────────────
FROM build AS production
ENV NODE_ENV=production
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
RUN groupadd --system nodejs && useradd --system --gid nodejs --create-home nodeuser \
  && chown -R nodeuser:nodejs /app
USER nodeuser
EXPOSE 4000
WORKDIR /app/apps/api
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && node dist/index.js"]
