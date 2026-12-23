# Channels

Member-only group chats: `Conversation` rows with `type: 'CHANNEL'` and an explicit `ConversationMember` list. Mounted at `/api/v1/channels`, team members only (clients get 403).

- Any team member can create a channel; only its creator can rename, archive, add or remove members (`assertChannelOwner`).
- Read/write access requires membership (`requireConversationAccess`, type `CHANNEL`).
- Archive is a soft delete (`deletedAt`).

## Routes

- `POST /` create
- `GET /:id` get one with members
- `PATCH /:id` rename (owner)
- `DELETE /:id` archive (owner)
- `GET /:id/members` members with `isOnline`
- `POST /:id/members` add members (owner)
- `DELETE /:id/members/:userId` remove member (owner)
- `POST /:id/avatar`, `DELETE /:id/avatar` set or remove the channel photo (any member; multipart field `avatar`, JPG/PNG/WebP up to 5 MB)
- `GET /:id/messages`, `GET /:id/messages/pinned`, `GET /:id/messages/:messageId/thread`, `GET /:id/search?q=`, `POST /:id/upload`: shared handlers from `shared/lib/conversation-message-routes.ts`
