# Search

Global search across messages, docs and meetings. Authenticated users only.

## Routes (`/api/v1/search`)

- `GET /messages?q=` — messages the caller can access across channels, DMs, project chats and imported conversations. Queries under 2 characters return `[]`.

## Code

- `search-global-messages.service.ts` — runs the per-source searches and applies conversation access checks.
- `search-messages.service.ts`, `search-docs.service.ts`, `search-meetings.service.ts` — Postgres full-text queries per source; each has its own access gate (see file headers).
- File search lives in `file-intelligence` (`POST /api/v1/file-intelligence/search`).
