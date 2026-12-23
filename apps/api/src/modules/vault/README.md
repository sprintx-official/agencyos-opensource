# Vault Module

Multi-environment credential storage with per-environment sharing.

## Concepts

- A **VaultEnvironment** is a named bucket of credentials, scoped to an account and optionally a project.
- A credential (`ProjectCredential`) lives inside exactly one environment.
- Environments are shared explicitly: the creator and `OWNER` users always see them; other users need a `VaultEnvironmentShare` row or `shareWithAllMembers = true` for project members / account assignees.

## Endpoints

- GET `/api/v1/vault/environments?accountId=&projectId=` — list visible envs (`projectId=null` returns account-level envs)
- POST `/api/v1/vault/environments` — create env
- GET `/api/v1/vault/environments/:id` — fetch a single env
- PATCH `/api/v1/vault/environments/:id` — rename / change kind / toggle "share with members"
- DELETE `/api/v1/vault/environments/:id` — soft-delete env (cascades to its credentials)
- POST `/api/v1/vault/environments/:id/shares` — add or upsert share (`{ userId, level }`)
- PATCH `/api/v1/vault/environments/:id/shares/:userId` — change level
- DELETE `/api/v1/vault/environments/:id/shares/:userId` — revoke

## Credential-level sharing

Credentials are also shareable on their own (`ProjectCredentialShare`), independent of the
environment. Each credential has a `restricted` flag:

- `restricted = false` (default): environment access also grants access to the credential.
- `restricted = true`: environment access is ignored — only OWNER, the credential creator,
  and explicit credential shares can see it. Use this to hide a `.env` while leaving other
  items in the same environment (e.g. a Production URL) visible to the wider team.

Credential share endpoints (under the credentials router):

- POST `/api/v1/credentials/:id/shares` — add or upsert share (`{ userId, level }`)
- PATCH `/api/v1/credentials/:id/shares/:userId` — change level
- DELETE `/api/v1/credentials/:id/shares/:userId` — revoke

The `restricted` flag is set via `PATCH /api/v1/credentials/:id` and requires manage rights.

## Access rules

Environment:

- View: OWNER, env creator, explicit `VaultEnvironmentShare`, or `shareWithAllMembers` + scope membership.
- Edit (add credentials): OWNER, env creator, or env share with `level = EDITOR`.
- Manage (rename/delete/share env): OWNER or env creator.

Credential (`credentialAccessClause` / `decorateCredential` in `credentials.service`):

- View: OWNER, credential creator, explicit `ProjectCredentialShare`, or — when not `restricted` —
  environment view access.
- Edit: OWNER, credential creator, credential share `EDITOR`, or — when not `restricted` —
  environment edit access.
- Manage (share / toggle `restricted`): OWNER or credential creator.
