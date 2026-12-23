# chat-cursors

Per-member delivered/read sequence cursors for a conversation. Backs read ticks.

## Routes

- `POST /api/v1/conversations/:id/cursor` body `{ deliveredSeq?, readSeq? }` (at least one). Advances the caller's cursor and returns `{ data: Cursor | null }`.
- `GET /api/v1/conversations/:id/cursors` returns `{ data: { members, cursors } }`.

The bootstrap response (`/messages/bootstrap`) also carries `cursors: { members, cursors }`.

## Socket

`chat:read` with `{ conversationId, messageIds?, readSeq? }` advances the caller's read cursor. Every advance emits `chat:cursor` `{ conversationId, userId, deliveredSeq, readSeq }` to the conversation room.

## Tick rule

A message tick is blue when every other member's `readSeq` is at or past the message `seq`.
