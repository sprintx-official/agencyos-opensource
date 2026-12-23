# Microsoft Teams chat import

Staff connect a Microsoft work account in Settings. From an account or project's Teams tab, select each one-to-one or group chat to share. Multiple chats can target the same account/project; one provider chat has one destination and one message store regardless of how many employees connect it. Project-linked chats roll up to the project's current parent account. Linking a chat already shared elsewhere returns a conflict; an owner can remove its AgencyOS copy before linking it elsewhere.

## Microsoft setup

Reuse an existing Entra application or configure a separate application through the existing Microsoft environment variables. Add **delegated** Microsoft Graph permissions `User.Read` and `Chat.Read`, plus `offline_access`. Grant consent according to the tenant's policy. Do not add application-wide chat permissions for this workflow.

Set `MICROSOFT_TENANT_ID`, `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `FRONTEND_URL`, `TEAMS_CALLBACK_URL`, and `TEAMS_TOKEN_STORE_KEY`. Use a random key of at least 32 characters, such as `openssl rand -base64 32`; retain it across deployments. Register `TEAMS_CALLBACK_URL` as a **Web** redirect URI in Entra. Production callback: `https://api.example.com/api/v1/microsoft-teams/callback`. Use the API's actual local port for development. Set Teams variables only when enabling the feature; API boot does not require them.

Run `pnpm db:migrate:dev` against `.env.dev` during development and the normal migration deployment workflow in production. Each staff member then connects their own Microsoft account. Microsoft's admin consent can approve the scopes centrally, but staff still authorize their own delegated connections. This does not change AgencyOS login.

Only the configured tenant is supported in this version. Federated chats available to the employee in that tenant can work; guest sign-in to another resource tenant is not supported. Reconnect preserves the Microsoft identity. Disconnect first to switch accounts.

## Access and data

Only explicitly selected one-to-one and group chats are imported. Discovery requests chat and participant metadata, not message bodies. Direct chats use the other participant’s display name in the picker and shared copy. Untitled groups use up to three other participant names; a generic fallback remains when Microsoft supplies no usable names. Meeting chats and unknown chat types are rejected. Connection ownership does not grant destination access. Account-linked copies follow account sales/owner visibility; project-linked copies follow project visibility, including when shown in the account view. Client portal users cannot connect or read Teams copies. No raw provider tokens, pagination links for imported messages, or credential metadata are exposed by readers.

Tokens use AES-256-GCM at rest, PKCE, a short-lived HttpOnly browser binding and hashed single-use state for OAuth, and serialized refreshes. Plain text message snapshots contain sender display name, timestamp, attachment presence, and deletion markers. HTML is stripped and rendered as text. Attachments stay in Microsoft Teams. Messages are not automatically added to AI context or existing imported-chat analysis.

Disconnect deletes credentials, pending authorizations and that employee's sync sources. Shared snapshots remain visible under destination permissions. Stop my sync source affects only the selected employee/chat pair. An owner can remove the shared chat, which deletes its imported messages and all sync sources from AgencyOS; the original Teams chat is untouched.

## Sync

Poll every five minutes only when configured. Initial link triggers a background pass; Sync now is also available in each chat's action menu. Scheduling uses the last attempt time so failed chats cannot starve later chats. Each pass handles up to four 50-message pages and saves continuation URLs. History is complete only after the final page. Later scans request messages by modification time with a one-minute overlap; edits/deletion markers are upserted. Deduplication uses provider chat ID and chat + provider message ID. A renewable database lease fences competing sync workers and commits page data with its checkpoint in a bounded 60-second transaction. Sources are tried in deterministic order; an inaccessible employee source falls back to another participant. Rate limits/transient failures preserve the checkpoint for the next run. Invalid/expired Microsoft credentials require reconnecting.

## Routes

Relative to `/api/v1/microsoft-teams`. All but callback require AgencyOS staff authentication and return no-store responses.

- `GET /connection`, `POST /authorize`, `GET /callback`, `DELETE /connection`: own connection.
- `GET /discover?cursor=`: own one-to-one/group chat metadata, paginated.
- `GET /chats?accountId=` or `?projectId=`: destination-scoped copies.
- `POST /chats`: `{chatId, accountId}` or `{chatId, projectId}`; verifies provider access before linking.
- `GET /chats/:id/messages?page=`: 50-message pages, newest page first and chronological within the page.
- `POST /chats/:id/sync`: request background sync.
- `DELETE /chats/:id/source`: stop current employee source.
- `DELETE /chats/:id`: owner removal of shared local copy.

Verification: module Vitest suites cover OAuth, boundary policy, linking, and sync checkpoints; the frontend suite covers explicit selection/linking and recoverable errors. Dev-database tests also verify canonical linking across employees, access denial, project reparenting, OAuth token persistence/replay and a full fifty-message page. Real Microsoft consent and live chat reads require a configured app and a participating employee.
