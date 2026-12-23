# Conversation settings

## Routes

Mounted at `/api/v1/conversation-settings`, team members only.

- `GET /:conversationId` read settings
- `PATCH /:conversationId` update settings (`updateConversationSettingsSchema`)

## Rules

Project chats and regular channels expose shared settings at
`/api/v1/conversation-settings/:conversationId`. Any member with conversation access may read the
settings. Updates use the same permissions as member management: the channel creator for regular
channels and OWNER or BD users for project chats.

Direct messages and imported conversations are intentionally unsupported. The huddle recording
preference is copied to each new huddle so an active huddle does not change when its conversation
setting changes.

Responses include `photo`: `{ kind, targetId, avatarUrl, canChange }`. For a channel it points at the
channel (`POST /channels/:id/avatar`, any member); for a project chat it points at the project
(`POST /projects/:id/avatar`, OWNER/BD who can edit the project).
