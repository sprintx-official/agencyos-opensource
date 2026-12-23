# Docs module

Documents support nested pages, entity links, tags, shares, public read-only links, imports, and live collaborative body editing. Clients get no access to tags, shares or imports.

## Routes (`/api/v1/docs`)

- `docs.router.ts` — list, children, breadcrumbs, detail, create, update, delete, and `POST|DELETE /:docId/tags`.
- `doc-tags.router.ts` (`/tags`) — tag CRUD plus tag shares (creator or OWNER only).
- `doc-shares.router.ts` (`/:docId/share`, `/:docId/public`) — per-user shares and public links.
- `docs.import.router.ts` (`POST /import`) — Docmost zip import (100 MB cap).
- `document-history.router.ts` (`/:docId/history`) — version history, below.
- `docs.public.router.ts` (`POST /api/v1/public/docs/:slug`) — unauthenticated read of a public link, with optional password.

## Version history

Document history covers the title and body together. Hocuspocus persists current collaborative state at a 1.5-second debounce with a 5-second maximum; visible immutable checkpoints are created after 2 minutes idle or 10 minutes of continuous editing. Revisions are retained for the lifetime of the record, with hash-based duplicate suppression.

Contributors identify everyone who made an effective edit in a checkpoint window, plus its latest editor. This is checkpoint attribution rather than word-level authorship. Restoring preserves the replaced state and creates a new reversible revision.

History is available only to authenticated users with effective edit permission; view-only shares and public links cannot read or restore it.

- `GET /api/v1/docs/:docId/history`
- `GET /api/v1/docs/:docId/history/:revisionId`
- `POST /api/v1/docs/:docId/history/:revisionId/restore`
