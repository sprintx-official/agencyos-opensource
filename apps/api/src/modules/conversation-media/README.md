# Conversation Media Module

One generic media-library endpoint for any `Conversation` type — project chat,
channel, direct message, imported. Replaces the old per-feature endpoints
`/projects/:id/chat/media` and `/channels/:id/media`.

## Route

- GET `/api/v1/conversations/:id/media?type=media|files|links&cursor=&cursorId=&limit=`

`type` selects the tab; `cursor` / `cursorId` page (sentAt + id); `limit` ≤ 100.

## Access

Access is delegated to `shared/lib/conversation-access.ts::checkConversationAccess`
in `read` mode:

| Conversation type | Allowed callers                                        |
| ----------------- | ------------------------------------------------------ |
| `PROJECT_CHAT`    | callers passing `checkProjectAccess` for the project   |
| `CHANNEL`         | OWNER, or a `ConversationMember`                       |
| `DIRECT`          | a `ConversationMember` (no OWNER bypass — DMs private) |
| `IMPORTED`        | OWNER, or BD with account access                       |

`not-found` → 404. Any other denial → 403.

## Listing

The route resolves access then delegates to
`shared/lib/conversation-media.ts::listConversationMedia`, which is
conversation-id-keyed and type-agnostic. No per-type branching here.
