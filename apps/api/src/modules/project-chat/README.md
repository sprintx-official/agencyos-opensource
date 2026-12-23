# Project Chat

Internal team chat for a project (`Conversation` with `type: 'PROJECT_CHAT'`). Mounted at `/api/v1/projects/:id/chat`, team members only; access is `checkProjectAccess`.

## Routes

- `GET /messages`, `GET /messages/pinned`, `GET /messages/:messageId/thread`, `GET /search?q=`, `POST /upload`: shared handlers from `shared/lib/conversation-message-routes.ts` (with message references). A project without a conversation yet returns empty results.
- `GET /members` project chat members with `isOnline`
- `POST /ensure` create the conversation if missing (advisory-locked)

Other files: `project-chat.references.ts` (doc/file/task/blocker reference hydration and validation), `context-nudge.service.ts`, `celebrations.service.ts`.
