# @agencyos/api

Express 5 + Prisma 7 + PostgreSQL + Socket.io API for AgencyOS. AI workers (@ghazi, import parsing, CV fill) run inside the API process when `ANTHROPIC_API_KEY` is set.

## Layout

- `src/index.ts` — app wiring, route mounting, cron and worker start-up
- `src/modules/<name>/` — one folder per domain: router (routes only), service (logic + Prisma), schema (Zod), README
- `src/shared/` — middleware, Pino logger, R2 client, tokens, rate limiting, socket setup
- `prisma/` — schema, migrations, seed

## Commands

```bash
pnpm --filter @agencyos/api dev     # tsx watch (usually via root `pnpm dev`)
pnpm --filter @agencyos/api build   # prisma generate && tsc
pnpm --filter @agencyos/api test    # vitest run (needs a database for DB-backed tests)
```

Schema changes: `pnpm db:migrate:dev` from the repo root. The API image applies pending migrations when the container starts.

## Config

Optional workers and crons gate on their own env vars, so the API boots without them. Full list: `docs/runbooks/env-vars.md`.

Rules: `docs/conventions.md`.
