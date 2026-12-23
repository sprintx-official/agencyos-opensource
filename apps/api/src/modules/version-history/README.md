# Rich-text version history

Version history stores immutable, full normalized-HTML snapshots in PostgreSQL for document title/body content and task descriptions. It does not version task release notes or the other collaborative task fields.

## Checkpoints and storage

- Hocuspocus keeps the current Yjs document durable with a 1.5-second debounce and a 5-second maximum debounce.
- A visible history checkpoint is created after 2 minutes without another effective content change, or after 10 minutes of continuous changes.
- Identical normalized content is deduplicated by SHA-256 against the latest revision.
- Revisions have lifetime retention. There is no automatic cleanup; any future cleanup is an explicit manual operation.
- A collaborative checkpoint has one latest editor and the deduplicated set of users who made effective changes during its window. It does not claim per-word authorship.

Document revisions include both the REST-saved title and the collaborative body. Task revisions contain the description only. Creation and import establish baselines, while API replacements and automatic checkpoints use their matching trigger.

## Restore behavior

Restores are serialized per subject. The service captures the state being replaced as a safety revision, applies the selected content through the live collaboration room when present, and creates a new `RESTORE` revision that references its source. Earlier and later states therefore remain reversible.

Only authenticated users with effective edit permission may list, inspect, or restore history. Missing subjects return 404; view-only and public access is denied. Revision IDs are always checked against the parent subject.

## Routes

- `GET /api/v1/docs/:docId/history`
- `GET /api/v1/docs/:docId/history/:revisionId`
- `POST /api/v1/docs/:docId/history/:revisionId/restore`
- `GET /api/v1/tasks/:id/description-history`
- `GET /api/v1/tasks/:id/description-history/:revisionId`
- `POST /api/v1/tasks/:id/description-history/:revisionId/restore`

List routes use opaque cursor pagination. Detail routes return the selected revision and its immediately preceding revision for difference rendering.
