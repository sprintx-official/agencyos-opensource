# GIF Search

Server-side proxy for the chat GIF picker; `GIPHY_API_KEY` stays on the server. Giphy client, query schemas and attach helper live in `shared/lib/giphy.ts` (shared with sticker-search). Mounted at `/api/v1/gifs`, team members only.

- `GET /trending?limit=24&offset=0` and `GET /search?q=...&limit=24&offset=0` → `{ data: GiphyResult[] }` (`{ id, title, preview, full }`, each `{ url, width, height }`)
- `POST /attach` → `{ data: GiphyAttachment }`; creates an `Attachment` with sentinel `storageKey = 'giphy:<id>'` and `storageUrl` set to the Giphy URL (host must be giphy.com). `files.router` serves `storageUrl` directly for that prefix (`isExternalAttachment`).

If `GIPHY_API_KEY` is unset the endpoints return an empty array and log a warning. Rating is fixed at `pg-13`.
