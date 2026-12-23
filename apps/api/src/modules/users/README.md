# Users

Profiles, roles, invites, shifts and avatars. Mounted at `/api/v1/users`; all routes require auth.

## Routes

Team only unless noted.

- `GET /` — list users (`role`, `status` filters). Email, phone and client account are returned only to OWNER and HR.
- `GET /designations` — distinct designations.
- `GET /:id` — BUILDER and CLIENT can read only themselves (CLIENT allowed).
- `PUT /:id` — OWNER or self (CLIENT allowed); only OWNER can change email.
- `PATCH /:id/status` — OWNER, HR. Cannot deactivate yourself; HR cannot touch OWNER. Deactivation revokes OAuth tokens and disconnects live sockets.
- `PATCH /:id/role` — OWNER; not your own role.
- `PATCH /:id/designation` — OWNER, HR.
- `PATCH /:id/password` — OWNER, HR; not your own; HR cannot reset OWNER.
- `PATCH /me/hide-finance` — OWNER and BD roles (CLIENT allowed); requires the current password.
- `POST /invite` — OWNER, HR (HR cannot invite OWNER). CLIENT invites need `accountId` and `projectIds`; invites expire after 72 hours.
- `GET|PUT /:id/client-projects` — OWNER, BD roles, HR; replaces a client's project memberships and drops them from removed project rooms.
- `PATCH /:id/shift`, `POST /shift/bulk-assign` — OWNER, HR; clients cannot get shifts.
- `POST /:id/avatar` (multipart `avatar`, JPG/PNG/WebP up to 5 MB), `DELETE /:id/avatar`, `GET /:id/avatar-url` — avatar changes are OWNER or self; the replaced R2 object is deleted.

## Code

`users.service.ts`, `users.admin.service.ts`, `users.avatar.service.ts` hold the logic; routers only wire middleware.
