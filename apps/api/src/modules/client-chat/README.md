# Client Chat

Messaging surface for CLIENT-role users. Clients only see DIRECT and CHANNEL conversations they belong to; project chats are never exposed. Mounted at `/api/v1/client-chat`.

## Routes

- `GET /conversations` (clients only) accessible conversations with last message, pin state and unread count
- `GET /contacts/:clientUserId` (OWNER, HR) list the team members a client may message
- `POST /contacts` (OWNER, HR) grant a client-to-team contact `{ clientUserId, teamUserId }`; both users must be active
- `DELETE /contacts/:clientUserId/:teamUserId` (OWNER, HR) revoke

## Access

`client-chat-access.service.ts` backs `checkConversationAccess` for clients: a client may open a DM only with an approved `ClientChatContact` (`canClientMessageTeamMember`, `hasClientDirectConversationAccess`).
