# DMs

1-on-1 direct messages. A DM is a `Conversation` with `type: 'DIRECT'`, no `accountId` / `projectId`, and two `ConversationMember` rows. Mounted at `/api/v1/dms`.

- Any authenticated user may open a DM with another active user; clients only with approved contacts (`canClientMessageTeamMember`).
- Access on every `/:id` route is `requireConversationAccess` (type `DIRECT`); read for GETs, write for upload.
- Message list, pinned, thread, search and upload are the shared handlers in `shared/lib/conversation-message-routes.ts` (with message references).

## Routes

- `POST /with/:userId` find-or-create (idempotent, serialized by a Postgres advisory lock on the sorted user-id pair)
- `GET /:id` get one
- `GET /:id/messages` cursor/after pagination
- `GET /:id/messages/pinned`
- `GET /:id/messages/:messageId/thread`
- `GET /:id/search?q=` (min 2 chars)
- `POST /:id/upload` multipart `file`

Real-time sending/editing goes through `shared/socket/conversation-message-handlers.ts`.
