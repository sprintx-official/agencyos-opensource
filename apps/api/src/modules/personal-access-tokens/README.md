# Personal Access Tokens

Long-lived bearer tokens for the MCP server and other scripted access. Mounted at `/api/v1/personal-access-tokens`; team members only, you manage your own tokens.

## Routes

- `GET /` — active (non-revoked) tokens.
- `POST /` — `{ name, scopes, expiresAt }`; the full token is returned once as `data.fullToken`.
- `DELETE /:id` — revoke (sets `revokedAt`); 404 if not yours.
- `GET /:id/activity?limit=` — MCP audit log for one token (default 50, max 200).

## Token format

`agos_pat_<base62>`. The first 8 characters after the prefix are the unique lookup `prefix`; the full token is bcrypt-hashed. Verification also requires an ACTIVE, non-deleted user.

## Scopes

- `bd:read` — read BD data over MCP.
- `bd:redact-finance` — same, with financial fields stripped.
- `finance:read` — finance feed; only OWNER can create one (enforced in `createPat`).

Internal-only scopes `agent:task-write` and `agent:project-chat-write` exist in the service type but are not creatable through the API.
