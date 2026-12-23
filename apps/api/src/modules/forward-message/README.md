# forward-message

Forwards a chat message to one or more other live-chat conversations (project chat, channel, or DM). The wire transport is the socket event `chat:forward` registered in `apps/api/src/shared/socket/chat-forward-handlers.ts`.

## Surface

- `createForwards({ userId, role, sourceMessageId, targetConversationIds })` — validates source + target access via the unified `checkConversationAccess` oracle, creates one new `Message` per accepted target inside a transaction. The original sender is preserved in `metadata.forwardedFrom`; mentions, files, and link previews are carried over.

## Constraints

- Source and targets must be one of `FORWARDABLE_CONVERSATION_TYPES` (`PROJECT_CHAT`, `CHANNEL`, `DIRECT`). `IMPORTED` conversations are out of scope.
- System messages cannot be forwarded.
- The forwarding user becomes the new message's sender. The original sender is preserved in `metadata.forwardedFrom`.
- Forwarding a forwarded message stores the immediate source only — no forward chain.
- Targets the user lacks write access to are skipped silently; the ack `count` reflects successful forwards.

## Broadcast

Each created message is emitted on `conversation:${targetId}` only — matches `chat:send`. No per-type room special cases, so future room renaming touches one place. Recipient notifications go through `dispatchForMessage` so DMs, project chats, and channels follow the same fan-out rules they do for any normal send.
