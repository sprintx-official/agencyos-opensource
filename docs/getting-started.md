# Getting started

## Prerequisites

| Tool       | Version                                                   |
| ---------- | --------------------------------------------------------- |
| Node.js    | `.nvmrc` pins 22.23.4; root `engines` requires `>=22`     |
| pnpm       | 9.15.0 (`packageManager`; `corepack enable` provides it)  |
| PostgreSQL | With `psql`, `createdb`, `dropdb` and `pg_dump` on `PATH` |
| Storage    | An S3-compatible bucket (Cloudflare R2)                   |
| SMTP       | Any SMTP account                                          |
| Docker     | Optional, for the file extractor                          |

## Install

```bash
pnpm install
```

`.npmrc` sets `ignore-scripts=true`, so no package install or `prepare` scripts run. That means:

- Generate the Prisma client yourself: `pnpm db:generate`.
- Install Git hooks yourself if you want them: `pnpm exec husky`.

## Environment

Copy the template and fill it in. `pnpm dev` copies `.env.dev` over `.env` on every run.

```bash
cp .env.example .env.dev
```

The API exits at startup unless these are set: `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `FRONTEND_URL`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`, `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`.

### Variables in `.env.example`

| Variable                               | Required | Purpose                                                     |
| -------------------------------------- | -------- | ----------------------------------------------------------- |
| `DATABASE_URL`                         | Yes      | PostgreSQL connection string                                |
| `JWT_SECRET`                           | Yes      | Token signing secret (use two different long random values) |
| `JWT_REFRESH_SECRET`                   | Yes      | Token signing secret (use two different long random values) |
| `JWT_ACCESS_EXPIRY`                    | No       | Token lifetime                                              |
| `JWT_REFRESH_EXPIRY`                   | No       | Token lifetime                                              |
| `PORT`                                 | No       | API listen port                                             |
| `FRONTEND_URL`                         | Yes      | Web origin for CORS, sockets and email links                |
| `NODE_ENV`                             | No       | Runtime mode                                                |
| `TASK_COLLABORATION_ENABLED`           | No       | Collaborative task editing (server and web flags)           |
| `VITE_TASK_COLLABORATION_ENABLED`      | No       | Collaborative task editing (server and web flags)           |
| `SMTP_HOST`                            | Yes      | Outbound email                                              |
| `SMTP_PORT`                            | No       | Outbound email                                              |
| `SMTP_USER`                            | Yes      | Outbound email                                              |
| `SMTP_PASS`                            | Yes      | Outbound email                                              |
| `SMTP_FROM`                            | Yes      | Outbound email                                              |
| `MICROSOFT_TENANT_ID`                  | No       | Microsoft Graph application credentials                     |
| `MICROSOFT_CLIENT_ID`                  | No       | Microsoft Graph application credentials                     |
| `MICROSOFT_CLIENT_SECRET`              | No       | Microsoft Graph application credentials                     |
| `MICROSOFT_CAREERS_MAILBOX`            | No       | Mailbox read by hiring                                      |
| `TEAMS_CALLBACK_URL`                   | No       | Teams OAuth callback and token encryption key               |
| `TEAMS_TOKEN_STORE_KEY`                | No       | Teams OAuth callback and token encryption key               |
| `R2_ACCOUNT_ID`                        | Yes      | Object storage                                              |
| `R2_ACCESS_KEY_ID`                     | Yes      | Object storage                                              |
| `R2_SECRET_ACCESS_KEY`                 | Yes      | Object storage                                              |
| `R2_BUCKET_NAME`                       | Yes      | Object storage                                              |
| `R2_ENDPOINT`                          | Yes      | Object storage                                              |
| `EXTRACTOR_URL`                        | No       | File extraction service and its shared secret               |
| `EXTRACTOR_SHARED_SECRET`              | No       | File extraction service and its shared secret               |
| `ANTHROPIC_API_KEY`                    | No       | Assistant, import parsing, form filling                     |
| `GIPHY_API_KEY`                        | No       | Chat GIF picker                                             |
| `GITHUB_INTEGRATION_ENABLED`           | No       | GitHub App integration                                      |
| `GITHUB_APP_ID`                        | No       | GitHub App integration                                      |
| `GITHUB_APP_SLUG`                      | No       | GitHub App integration                                      |
| `GITHUB_CLIENT_ID`                     | No       | GitHub App integration                                      |
| `GITHUB_CLIENT_SECRET`                 | No       | GitHub App integration                                      |
| `GITHUB_APP_PRIVATE_KEY_B64`           | No       | GitHub App integration                                      |
| `GITHUB_WEBHOOK_SECRET`                | No       | GitHub App integration                                      |
| `GITHUB_TOKEN_STORE_KEY`               | No       | GitHub App integration                                      |
| `GITHUB_CALLBACK_URL`                  | No       | GitHub App integration                                      |
| `GITHUB_SNAPSHOT_MAX_ARCHIVE_BYTES`    | No       | Limits for repository snapshots                             |
| `GITHUB_SNAPSHOT_MAX_EXTRACTED_BYTES`  | No       | Limits for repository snapshots                             |
| `GITHUB_SNAPSHOT_MAX_ENTRIES`          | No       | Limits for repository snapshots                             |
| `GITHUB_SNAPSHOT_TIMEOUT_MS`           | No       | Limits for repository snapshots                             |
| `GITHUB_AGENT_MAX_REPOSITORIES`        | No       | Limits for assistant repository access                      |
| `GITHUB_AGENT_MAX_REFS_PER_REPOSITORY` | No       | Limits for assistant repository access                      |
| `ATTENDEE_API_URL`                     | No       | External meeting recorder                                   |
| `ATTENDEE_API_KEY`                     | No       | External meeting recorder                                   |
| `ATTENDEE_RECORDING_ORIGINS`           | No       | External meeting recorder                                   |
| `ATTENDEE_BOT_NAME`                    | No       | External meeting recorder                                   |
| `WEBSITE_DEPLOY_HOOK_URL`              | No       | Rebuild hook for a marketing site                           |
| `WEBSITE_DEPLOY_HOOK_DEBOUNCE_MS`      | No       | Rebuild hook for a marketing site                           |
| `WEBSITE_DEPLOY_HOOK_MAX_WAIT_MS`      | No       | Rebuild hook for a marketing site                           |
| `PORTFOLIO_PUBLIC_API_KEY`             | No       | Key required by public portfolio endpoints                  |
| `AGENCY_NAME`                          | No       | Company name used in assistant prompts                      |
| `VITE_AGENCY_NAME`                     | No       | Company name shown in the web app                           |
| `VITE_SUPPORT_EMAIL`                   | No       | Contact shown on the privacy page                           |
| `VITE_PORTFOLIO_SITE_URL`              | No       | Public portfolio site used in private links                 |
| `VITE_ALLOWED_HOSTS`                   | No       | Hosts allowed by `vite preview`                             |
| `SEED_ADMIN_EMAIL`                     | No       | First admin, read by `pnpm db:seed`                         |
| `SEED_ADMIN_PASSWORD`                  | No       | First admin, read by `pnpm db:seed`                         |
| `DEMO_USER_PASSWORD`                   | No       | Password for demo logins, read by `pnpm db:seed:demo`       |
| `VAPID_PUBLIC_KEY`                     | No       | Web push                                                    |
| `VAPID_PRIVATE_KEY`                    | No       | Web push                                                    |
| `VAPID_SUBJECT`                        | No       | Web push                                                    |

### Read by the code but not in `.env.example`

| Variable                                                                                  | Purpose                                                     |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `EGRESS_TEMPLATE_URL`             | Calls and recording                                         |
| `VITE_API_URL`, `VITE_LIVEKIT_URL`, `VITE_VAPID_PUBLIC_KEY`, `VITE_COLLABORATION_ENABLED` | Web build-time settings (read from the repo root env files) |
| `VITE_PROXY_TARGET`, `VITE_PROXY_ORIGIN`                                                  | Proxy the Vite dev server to a remote API                   |
| `COLLABORATION_ENABLED`, `GHAZI_ENABLED`, `GHAZI_USER_ID`, `LOG_LEVEL`, `OAUTH_ISSUER`    | Feature flags and runtime options                           |
| `ATTENDEE_MAX_CONCURRENT_BOTS`, `MEETING_TRANSCRIPT_VOCABULARY`                           | Meetings                                                    |

[runbooks/env-vars.md](runbooks/env-vars.md) has more detail.

## Database

```bash
createdb agencyos_dev        # then point DATABASE_URL at it
pnpm db:generate
pnpm db:migrate:dev          # applies migrations using .env.dev
pnpm db:seed
```

`pnpm db:seed` creates the first `OWNER` account from `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` (at least 12 characters) in `.env.dev`. Sign in with those at http://localhost:5173 and invite everyone else from the app. Running it again leaves an existing account unchanged.

### Demo data

To try the app with every screen filled in, set `DEMO_USER_PASSWORD` (at least 12 characters) in `.env.dev`, then run:

```bash
pnpm db:seed:demo
```

It adds one login per role (`demo.owner@example.com`, `demo.builder@example.com` and so on, listed when it finishes) with invented accounts, projects, tasks, chat, attendance, hiring and more. Dates are relative to the day you run it. Re-running adds only what is missing and resets the demo passwords. It also adds two custom access roles, each with a login (`demo.coordinator@example.com`, `demo.people@example.com`). It refuses to run when `NODE_ENV` is `production` or the database is not on this machine. Files are uploaded only if object storage is reachable.

`db:push` is disabled; change the schema with `pnpm db:migrate:dev`. `db:reset` drops `agencyos_dev`.

## Run

```bash
pnpm dev     # builds shared packages, then runs api (:4000) and web (:5173)
```

The egress template runs with the other apps (port 5180).

## Build, check and test

```bash
pnpm db:generate                               # once, before type-checking or building
pnpm build
pnpm lint
pnpm exec tsc --noEmit -p apps/web/tsconfig.json
pnpm exec tsc --noEmit -p apps/api/tsconfig.json
pnpm --filter @agencyos/api test               # many tests need a PostgreSQL database
pnpm knip
```

On a Node version the toolchain does not list, add `--config.engine-strict=false` to the pnpm command.

The web app has no `test` script.

## Docker Compose

`docker-compose.yml` starts only the file extractor on `127.0.0.1:18080`. It does not start PostgreSQL, the API or the web app.

```bash
docker compose --env-file .env.dev up -d file-extractor
```

The first build is large and startup downloads models; the container is capped at 12 GB of memory. Set a strong `EXTRACTOR_SHARED_SECRET` outside local development.
