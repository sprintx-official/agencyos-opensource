# File Intelligence

Eager text extraction for every attachment, via the extractor sidecar (Docling / Tika / Whisper), indexed for full-text search.

## Routes (`/api/v1/file-intelligence`, team only)

- `GET /extraction/dashboard` — OWNER; queue counts, recent failures, extractor version.
- `POST /extraction/backfill` — OWNER; enqueue by account, project, mime type or date range.
- `POST /extraction/project/:projectId/make-ai-ready` — project members; enqueue a whole project.
- `GET /extraction/:attachmentId`, `/content`, `/audit` — file access required.
- `POST /extraction/:attachmentId/retry|cancel|reextract` — file access plus uploader or OWNER.
- `POST /search` — full-text search over extracted content the caller can access.

## How it works

- `queue.ts` — pg-boss queues per media kind (`extract.document`, `.email`, `.audio`, `.video`, `.archive`, `.identity`); these names are persisted in pg-boss, so renaming orphans queued jobs.
- `worker.ts` / `worker-outcome.ts` — call the extractor, store the bundle in R2 (`r2-bundle.ts`), index the body, record audit rows; failures are classified from the error text and retried up to 3 times unless permanent.
- `audit.service.ts` — per-attachment event log.

## Env

`EXTRACTOR_URL` and `EXTRACTOR_SHARED_SECRET` (workers and enqueueing are skipped when unset), `DATABASE_URL` for pg-boss.
