# chat-sync

The local-first chat sync backend. It gives every message a **gap-free, per-conversation
sequence** and exposes a **delta feed** so a client can go
offline, come back, and catch up to the exact current state with **no message loss** — every
create, edit, delete, react, and pin is replayable from a single ordered
stream.

Design spec: [`docs/superpowers/specs/2026-06-03-local-first-chat-design.md`](../../../../../docs/superpowers/specs/2026-06-03-local-first-chat-design.md).

## serverSeq vs updatedSeq

Two bigint sequences live on `Message`, both drawn from the same per-conversation counter
(`Conversation.msgSeq`):

- **`serverSeq`** — **creation order**. Set once, at insert, and never changed. This is the stable
  identity/ordering key for a message.
- **`updatedSeq`** — **last-mutation order**. Bumped to a fresh sequence value on every server-side
  mutation of that message: create, edit, delete, react, pin. On creation
  `serverSeq === updatedSeq`; thereafter `updatedSeq` moves ahead each time the row changes.

**The delta feed is keyed on `updatedSeq`**, not `serverSeq`. That is what makes a mutation to an
_old_ message (an edit, a delete tombstone) visible
to a client that is catching up — the row re-surfaces at the tail of the feed with a new
`updatedSeq`.

## The row-lock invariant (`seq.ts`)

`nextSeq(tx, conversationId)` is the **only** way to mint a sequence value. It does:

```sql
UPDATE "conversations" SET "msgSeq" = "msgSeq" + 1 WHERE "id" = $1 RETURNING "msgSeq"
```

The `UPDATE … RETURNING` takes a row lock on the conversation, so concurrent writers to the same
conversation are serialized and values come out **gap-free and commit-ordered**.

- **NEVER** derive a sequence from `MAX(serverSeq)+1` (races produce gaps/dupes).
- **NEVER** derive ordering from `sentAt` or any wall-clock timestamp (clock skew, not gap-free).
- `nextSeq` **must be called inside the same transaction as the write it stamps** — otherwise the
  number can be assigned and committed (or rolled back) independently of the row it labels, breaking
  the gap-free + commit-ordered guarantee.

`bumpUpdatedSeq(tx, conversationId, messageId)` is the convenience wrapper: it calls `nextSeq` and
writes the result onto `message.updatedSeq` in one transaction, returning the new seq. It is used by
every mutation handler (edit/delete/react/pin). Message **creation** stamps `serverSeq` and
`updatedSeq` directly from a single `nextSeq` call in the insert transaction (see
`shared/socket/conversation-message-create.ts`).

`bumpUpdatedSeqWhere(client, where)` stamps a set of messages with one locked block per conversation; use it instead of looping `bumpUpdatedSeq`.

## The delta contract (`delta.service.ts`, `delta.router.ts`)

**Endpoint:** `GET /api/v1/conversations/:id/messages/delta?afterSeq=&limit=`
(auth + conversation-membership gated).

- `afterSeq` — the client's high-water `updatedSeq`. The server returns rows with
  `updatedSeq > afterSeq`, ascending. Missing/negative is clamped to `0`.
- `limit` — page size. Default `200`, hard-capped at `500`.
- Response: `{ rows, hasMore }`. Each row is a **full wire message** — the SAME shape the live
  `chat:message` emits: `sender`, `reactions`, plus Number-converted
  `serverSeq`/`updatedSeq`. `getDelta` `include`s `MESSAGE_INCLUDE` and the router maps each row
  through `signMessageWithSeq` (the live mapper), so a PULL row applies through the **exact same
  upsert** as a live message — one idempotent writer for live and PULL. A reaction that bumps a
  message's `updatedSeq` re-surfaces it in the delta **with** its current reactions, so the client
  learns the new state.

`getDelta` over-fetches by one (`take: limit + 1`) and sets `hasMore = rows.length > limit`, then
trims the page. **`hasMore` is authoritative** — the client loops `GET … delta` advancing
`afterSeq` to the last row's `updatedSeq` while `hasMore` is true. Never infer end-of-stream from
the row count alone.

Two non-negotiable properties:

- **Deletes ride as tombstones.** A soft-deleted message (`deletedAt` set) is **RETURNED** in the
  delta, not omitted — its `updatedSeq` was bumped on delete, so it re-surfaces and the client
  learns the message is gone. Omitting it would leave a deleted message stuck on the client forever.
- **`getDelta` MUST be called with the hard prisma client.** The router calls
  `getDelta(prismaHard, …)`. The default `prisma` client applies a global `deletedAt: null` soft-
  delete filter; if you pass it here, every tombstone silently vanishes from the feed and deletes
  stop propagating. This is the single easiest way to break sync — pass `prismaHard`.

The route handler maps each row through the live `signMessageWithSeq`, which Number-converts `serverSeq`/`updatedSeq` before sending — see
_bigint → JSON_ below.

## The bootstrap contract (`bootstrap.service.ts`, `delta.router.ts`)

`GET /api/v1/conversations/:id/messages/bootstrap?limit=80` is the bounded first-sight
path. It is protected by the same team-client and conversation-read checks as delta,
returns at most 100 newest main-timeline rows in chronological order, and serializes
them through the same live wire mapper. The response is `{ rows, cursor }`, where
`cursor` is the conversation `msgSeq` read before the newest-page query. Reading the
head first means a concurrent message can only be harmlessly reapplied by the next
delta pull; the client cursor cannot skip a row absent from the bootstrap page.

## Other routes (`delta.router.ts`)

All mounted at `/api/v1/conversations/:id`, authenticated, with the same conversation-read check
(404 unknown conversation, 403 no access):

- `GET /threads/unread` unread thread summaries for the viewer.
- `GET /messages/:messageId/context` the message with surrounding context (404 if missing).

## Read and delivered state

Per-message receipts are gone. Read and delivered state lives in per-member cursors; see `modules/chat-cursors` (socket event `chat:cursor`).

## bigint → JSON

`serverSeq` / `updatedSeq` are **bigint** columns. Raw
bigints cannot be serialized by `JSON.stringify` or socket.io — they throw at emit/response time.
**Every socket emit and HTTP response Number-converts them before it leaves the process.** Helpers
(in `shared/socket/conversation-message-create.ts`):

- `toSeqNumber(value)` — `bigint | null → number | null`.
- `signMessageWithSeq(message)` — signs avatars **and** Number-converts `serverSeq`/`updatedSeq` on
  a full message payload.

On the HTTP side, `delta.router.ts` calls `signMessageWithSeq` per row, so the delta and the live
broadcast share one converter. If you add a new emit/response that carries
either seq, convert it — a raw bigint will break the wire.

## Invariants

Full normative list: the **14 no-data-loss invariants** in the design spec. The ones this module
enforces on the backend:

- **Durable `serverSeq` before broadcast** — the sequence is minted and committed in the same
  Postgres transaction as the insert; nothing is broadcast with a seq that isn't durably persisted.
- **One writer** — every sequence value comes from the single row-locked `nextSeq`; no `MAX()+1`, no
  timestamp-derived ordering.
- **Monotonic apply** — `updatedSeq` only advances. Stale
  snapshots can't resurrect a delete.
- **Tombstones** — deletes are soft-deletes that ride the delta feed (returned, not omitted), so a
  catching-up client always learns about a removal.
- **Separate send/delivery state** — delivered (rank 2) is tracked independently of read (rank 3),
  and the delivered fan-out is decoupled from (and never blocks) the send.
- **Every write is listed** — every message write site is listed in `message-write-scan.test.ts`; a
  new site must stamp a seq in its transaction or be added with a reason in the PR.
