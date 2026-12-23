# Conversations

Internal chat surface: channels, project chats and DMs in a sidebar with a thread pane. The same `ConversationDetailPane` / `MessageThread` also render imported (external) conversations inside the account workspace.

## Routes

- `/conversations` — sidebar with thread view (`?desk=tasks` swaps the pane for My Desk)
- `/conversations/:conversationId` — specific conversation
- `/conversations/dm/:userId` — find-or-create DM with `userId`, then redirect (`DmRedirector`)

## Key Components

- `index.tsx` — composer over `useSidebarScopes` (`hooks.ts`), `useConversationActions` and `useMentionRows` (`use-conversation-actions.ts`)
- `ConversationSidebar` with `PinnedSection`, `InternalSection`, `MentionsSection`, `SidebarFilterPills`, `ConversationCard`, `DmPickerPopover`
- `ConversationDetailPane` — picks the thread surface; `MessageThread` (imported chats) loads pages and applies edits through `use-message-thread-data.ts`
- `MessageThreadHeader`, `MessageList`, `MessageBubble`, `MessageAttachments`, `ConversationFileAttachments`, `InlineCardForm`
- `ContextMenu` (message actions), `ConversationContextMenu` (sidebar actions), `EditConversationModal` (title and platform of an imported conversation)
- `lib/multipart-upload.ts`, `import-attachment-upload.ts` — R2 multipart upload for imported-message attachments

## Notes

- Message edits on imported conversations use right-click menus and inline editors; only conversation metadata uses `EditConversationModal`.
- Project chats and regular channels expose Channel settings from the chat header on desktop and in
  the compact actions menu. The settings surface summarizes members, opens the existing member
  manager, and controls the default for automatic huddle recording. DMs do not expose it.
- Imported conversations are not listed in the sidebar. They are listed and edited under Accounts; importing opens the owning account's workspace tab.
- The sidebar loads one paginated list of internal conversations (channels, project chats, DMs) via `useConversationScope('internal')`.
- Search and the Unread / Pinned pills are applied server-side (query params in the query key), so they paginate the full result set. The Mentions pill is client-side, derived from the notifications feed.

## Direct Messages

1-on-1 chats between team members. A DM is a `Conversation` row with `type: 'DIRECT'`
and exactly two `ConversationMember` rows.

**Entry points:**

- `+` button in the sidebar header → `DmPickerPopover` → pick a teammate.
- Clicking a `@user` mention chip anywhere in the app — routes to `DmRedirector`.

**Rendering:** `ConversationCard` and `MessageThreadHeader` branch on
`type === 'DIRECT'` to show the OTHER member's avatar + name + online state
(no stored title). DMs share the internal scope with channels and project chats, ordered by `updatedAt` desc.

**Send/receive:** all conversation types (DMs included) use the unified
`useConversationSocket` hook (`@/features/projects/components/project-chat/use-conversation-socket`). It
joins the `conversation:${id}` Socket.io room and exposes the full chat API:
send, edit, delete, react, threading, pin, read receipts, typing. `ProjectChat`
takes a single `conversationId` prop.

**View tabs:** `ConversationDetailPane` passes `viewTabs` to `ProjectChat` for project
chats and DMs, which adds a Chat/Tasks/Deliverables/Docs/Blockers/Files strip under the header
(DMs get Chat/Tasks/Blockers, scoped to the other member; Files is project-only and replaced the
old media library side panel). The active view is the `?view=`
search param. See the projects feature README for details.

## Replying: threads vs quotes

Two independent reply modes, both offered on the hover toolbar and the right-click menu:

- **Reply in thread** — opens `ThreadPanel`; the reply is stored with `parentMessageId`
  and stays out of the main channel unless "also send to main" is checked.
- **Quote in reply** — loads the target into a quote bar above the main composer
  (`QuoteComposerBar`). Sending posts a normal channel message carrying
  `quotedMessageId`; it renders a `QuotedMessageCard` above its own text, and clicking
  that card scrolls to and highlights the original.

They compose: a thread reply can also quote. Quote state lives in `features/projects/components/project-chat/chat-quote.ts`,
keyed per composer (`<conversationId>:<parentMessageId|main>`) so a channel and its open
thread hold separate quotes. The server rejects a quote of a deleted message or one from
another conversation with `quoted-not-found`.

👍 and ✅ are pinned to the left of the hover toolbar as one-click reactions — the same
toggle path as the emoji picker, so they merge into existing reaction chips.
