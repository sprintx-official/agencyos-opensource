# forward-message

Right-click a message in live chat (project chat, channel, DM) → "Forward" → pick destinations → message is re-sent with a "Forwarded from <original sender>" header.

## Pieces

- `forward-message-store.ts` — Zustand store: `{ isOpen, sourceMessage, sourceMembers, open(msg, members?), close() }`. Mounted globally through `MessageActionModals`.
- `components/forward-message-modal.tsx` — the dialog.
- `components/recipient-picker.tsx` — searchable, multi-select, grouped (Direct / Channels / Projects).
- `components/forwarded-message-preview.tsx` — read-only preview of the source message inside the modal.
- `components/forwarded-message-card.tsx` — renders an inline forwarded message card in any chat surface. Lives under this feature (not under `project-chat/`) so future chat surfaces can render forwarded cards without depending on the project-chat folder.
- `hooks/use-forward-targets.ts` — TanStack Query against `GET /import/conversations`; drops types failing `isForwardableConversationType` and classifies the rest into Direct/Channel/Project.
- `hooks/use-forward-message.ts` — wraps `socket.emit('chat:forward', …)` with toast + loading state.

## Future-proofing

- The list of conversation types that may be forwarded is the single constant `FORWARDABLE_CONVERSATION_TYPES` in `@agencyos/types`. Adding a new chat type to forwarding is a one-line change in that file; both the API service and `use-forward-targets.ts` read it through `isForwardableConversationType`; the per-kind labels in `classify` still need a case.
- Access checks reuse the unified `checkConversationAccess` oracle in `apps/api/src/shared/lib/conversation-access.ts`. When chat access rules evolve, forwarding inherits the change automatically.
- The receive path needs no special handling: forwarded messages arrive as ordinary `chat:message` events whose `metadata.forwardedFrom` instructs the renderer to use `ForwardedMessageCard`.

## Wire-up

Open the modal from anywhere:

```ts
useForwardMessageStore.getState().open(chatMessage, members)
```

The modal renders via the global mount in `app-routes.tsx`.
