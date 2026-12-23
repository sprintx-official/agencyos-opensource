# Packages

Every `package.json` in the root workspace is currently `"private": true`, so nothing can be published by accident.

| Package                     | Path                      | In pnpm workspace | Publish?         |
| --------------------------- | ------------------------- | ----------------- | ---------------- |
| `@agencyos/types`           | `packages/types`          | Yes               | Candidate        |
| `@agencyos/validation`      | `packages/validation`     | Yes               | Candidate        |
| `@agencyos/api`             | `apps/api`                | Yes               | No (application) |
| `@agencyos/web`             | `apps/web`                | Yes               | No (application) |
| `@agencyos/egress-template` | `apps/egress-template`    | Yes               | No (application) |
| `agencyos-mac-bridge`       | `services/mac-bridge`     | No (npm)          | Possible later   |
| `file-extractor` (Python)   | `services/file-extractor` | No                | No (container)   |

`services/meeting-recorder` has no package manifest.

## `@agencyos/types`

TypeScript types and a few runtime constants for the API contract. Public API: everything exported from `src/index.ts` (import from the package root). Areas include users and roles (`UserRole`, `SALES_ROLES`, `BD_ROLES`, `hasRole`), accounts, projects, tasks, messages and chat sockets, meetings, docs, files, hiring and attendance. CommonJS output in `dist/`, no runtime dependencies.

## `@agencyos/validation`

Zod schemas for request payloads and forms, shared by the API and web app. Public API: everything exported from `src/index.ts`, organised by domain (`auth`, `account`, `project`, `task`, `message`, `meeting`, `doc`, `file` and others). Depends on `zod` and `@agencyos/types`. CommonJS output in `dist/`.

## Before publishing types and validation

Choose a license and npm scope; then for each package remove `private`, set a real version, add `license`, `repository`, `files` (`["dist"]`), `exports` and `publishConfig`, and emit declaration maps if wanted. `workspace:*` is rewritten by `pnpm publish`. Neither package has a README or a test script of its own yet.

## Applications

- **`@agencyos/api`**: HTTP API, sockets, cron and workers. Its interface is the REST API under `/api/v1`, not a JS import.
- **`@agencyos/web`**: the React SPA.
- **`@agencyos/egress-template`**: call-recording layout page.

## Services

- **`agencyos-mac-bridge`**: Claude Code channel that receives orders from the API using a personal access token.
- **`file-extractor`**: FastAPI service using Docling, Tika and faster-whisper.
- **`meeting-recorder`**: deployment files and patches for the third-party Attendee recorder (Elastic License 2.0; not vendored).
