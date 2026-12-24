# AgencyOS

AgencyOS is a self-hosted, single-tenant operating system for a services agency: sales pipeline, project delivery, team chat and calls, meetings, and a restricted client portal. It is a Turborepo monorepo with a React web app, an Express and PostgreSQL API and a few supporting services.

**License: none chosen yet.** No license has been chosen yet, so no rights to use, copy or redistribute this code are granted.

## Features

| Area            | What you get                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------------- |
| Sales           | Accounts, opportunities, sales channels, Fiverr dashboard                                          |
| Delivery        | Projects, deliverables, tasks, blockers, hours sheet                                               |
| Knowledge       | Collaborative docs, files, credential vault, attachment text extraction, search                    |
| Communication   | Project chat, channels, DMs, chat import, audio and video calls, meeting recording and transcripts |
| Client portal   | Read-and-act access to a client's own projects, docs, tasks, files and chat                        |
| Integrations    | GitHub, Microsoft Teams, Anthropic (project assistant), MCP server                                 |
| Operations      | Teams, asset management                                                                            |
| Attendance / HR | Attendance, leave, employee records                                                                |

## Screenshots

> Placeholder: `docs/screenshots/dashboard.png`
>
> Placeholder: `docs/screenshots/project-tasks.png`
>
> Placeholder: `docs/screenshots/chat.png`
>
> Placeholder: `docs/screenshots/client-portal.png`

## Quick start

You need Node 22 or newer, pnpm 9.15.0, PostgreSQL, an S3-compatible bucket (Cloudflare R2) and an SMTP account. The API refuses to boot without the storage and SMTP variables.

```bash
pnpm install
cp .env.example .env.dev    # fill in the required values
pnpm db:generate
pnpm db:migrate:dev
pnpm db:seed                # creates the first admin from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD
pnpm dev
```

The web app runs on http://localhost:5173 and the API on http://localhost:4000. Set `PORT=4000` as in `.env.example`. Full instructions: [docs/getting-started.md](docs/getting-started.md).

## Repo layout

| Path                   | What                                                                    |
| ---------------------- | ----------------------------------------------------------------------- |
| `apps/web`             | React single-page app                                                   |
| `apps/api`             | Express + Prisma + Socket.io API, including cron jobs and queue workers |
| `apps/egress-template` | Page LiveKit egress renders to record calls                             |
| `packages/types`       | Shared TypeScript types                                                 |
| `packages/validation`  | Shared Zod schemas                                                      |
| `services/`            | File extractor, meeting recorder, Mac bridge                            |
| `scripts`              | Database, audit and migration scripts                                   |
| `docs`                 | Documentation                                                           |

## Documentation

- [Product overview](docs/product-overview.md)
- [Getting started](docs/getting-started.md)
- [System design](docs/system-design.md)
- [Tech stack](docs/tech-stack.md)
- [Packages](docs/packages.md)
- [Contributing](CONTRIBUTING.md), [Code of conduct](CODE_OF_CONDUCT.md), [Security](SECURITY.md), [Changelog](CHANGELOG.md)
