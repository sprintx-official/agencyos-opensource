# Import Module

Chat-export import: parse pasted conversations (WhatsApp, Fiverr, Upwork, other chat platforms), commit them as imported conversations, and review them for commercial details before agents can read them. Mounted at `/api/v1/import`.

## Access

Team-only. Parse/commit/edit routes need OWNER or a BD role; conversation reads are scoped through `getConversationWithAuth`.

## Routes

`import.router.ts`:

- `POST /match-names`, `GET /detect?handle=&platform=` — match participants and detect an existing account/conversation
- `POST /parse` — parse raw content (see notes); `GET /jobs/:jobId` polls an async parse job
- `POST /` — commit a parsed import (creates account/project/conversation/messages, meetings and credentials in one transaction)
- `GET /batches`, `GET /batches/:id`
- `GET /conversations`, `GET /conversations/:id/import-source`
- `PATCH /conversations/:id`, `PATCH /conversations/:id/sales-channel`, `DELETE /conversations/:id`
- `POST /conversations/:id/reparse`

`import.messages-router.ts`:

- `GET /conversations/:id/messages`, `GET /conversations/:id/messages/pinned`
- `POST /conversations/:id/messages`, `PATCH /messages/:id`, `DELETE /messages/:id`

`import.agent-review-router.ts` (per message) and `import.bulk-review-router.ts` (per conversation) manage commercial-detail redaction:

- `GET|PATCH /messages/:id/agent-review` — stored review (redaction ranges, approval) guarded by a `contentDigest` so edits to the message make a stale review return 409 `STALE_REVIEW`
- `GET /conversations/:conversationId/agent-review` (paged reviews), `POST` to enqueue detection, `GET .../jobs/:jobId` to poll it

## Commercial detection

`import.commercial-detection.ts` asks Claude Haiku 5.5 to quote commercial details (prices, budgets) in each message; `import.agent-review.ts` turns the quotes into redaction ranges (`suggestAgentReview`) and `createAgentReview` stamps approved reviews. `import.agent-review-sql.ts` holds the review queries used by the bulk flow.

## Fiverr import over MCP

`import.fiverr-mcp.service.ts` backs the MCP tool `import_fiverr_conversation`: it builds `MessageInput`s from Fiverr messages (`import.fiverr-messages.ts`), drops ones already imported, runs `commitImport`, then downloads each message's Fiverr files (`import.remote-file.ts`) and stores them through `uploads/import-attachment-store.service.ts`.

## Notes

- `POST /parse` dispatches on `platform`: `FIVERR` → `parseFiverrWithLLM`,
  `WHATSAPP` → `parseWhatsAppExport` (deterministic regex parser in
  `import.whatsapp-parser.ts`, no LLM), anything else → `parseChatWithLLM`.
  `reparseConversation` dispatches the same way off the stored batch platform.
- Both LLM parsers run on Claude Haiku 5.5 (`runImportParse` in
  `shared/lib/llm-parser-model.ts`, built on `runStructuredJson`). JSON output is
  constrained by the schemas in `shared/lib/llm-parser-json-schemas.ts`
  (open-ended maps are `{ key, value }` arrays; structured outputs forbid free-form
  `additionalProperties`).
- `POST /parse` and `POST /conversations/:id/reparse` are **asynchronous for LLM
  platforms**: they enqueue an `import.parse` job and return `202 { jobId }`, polled
  via `GET /jobs/:jobId` until `COMPLETED`/`FAILED`. WhatsApp stays synchronous
  (deterministic parser, no LLM). Both paths require `ANTHROPIC_API_KEY`
  (`isAnthropicConfigured()`); without it the endpoints return `503`.
- `GET /conversations` takes an optional `scope` query param (`internal` |
  `imported`) that filters by conversation type — `internal` covers CHANNEL,
  DIRECT, and PROJECT_CHAT in one flat list — an optional `filter` param
  (`unread` | `pinned`) applied server-side, plus `page` / `limit` for
  pagination, and `search` / `platform`. The sidebar uses one
  independently-paginated request per scope. On `page=1` (and only when no
  `filter` is set) the user's pinned conversations for that scope are always
  included even if they fall past the first page by `updatedAt`.
  `listConversations` and the unread lookup live in
  `import.conversations-list-service.ts`.
- Each `GET /conversations` row also carries `headSeq` (the chat's `msgSeq`), the viewer's
  `lastReadSeq` and `isMember` (conversation or project member, not role-only).
