# Sticker Search

Server-side proxy for the chat sticker picker. Same Giphy client as gif-search (`shared/lib/giphy.ts`, kind `stickers`, same `GIPHY_API_KEY`). Mounted at `/api/v1/stickers`, team members only.

- `GET /trending?limit=24&offset=0` and `GET /search?q=...&limit=24&offset=0` → `{ data: GiphyResult[] }`
- `POST /attach` → `{ data: GiphyAttachment }`; creates an `Attachment` with sentinel `storageKey = 'sticker:<id>'` and `storageUrl` set to the provider URL (host must be giphy.com). `files.router` serves `storageUrl` directly for that prefix (`isStickerAttachment`).

If `GIPHY_API_KEY` is unset the endpoints return an empty array and log a warning.
