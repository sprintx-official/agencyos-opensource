# Projects Module

Projects and their team members. Mounted at `/api/v1/projects`. Deliverables live under the same prefix, see `modules/deliverables`.

## Routes

- `GET /options` — lightweight `{ id, name, accountId }` list for pickers
- `GET /` — paginated list (`status`, `accountId`, `search`), with unread counts and deliverable progress
- `GET /:id`
- `POST /`, `POST /quick-create` (OWNER, BD roles)
- `PUT /:id` (OWNER, BD roles)
- `DELETE /:id` (OWNER, soft delete)
- `POST /:id/avatar`, `DELETE /:id/avatar` set or remove the project photo (OWNER, BD roles with the same reach as `PUT /:id`; multipart field `avatar`, JPG/PNG/WebP up to 5 MB). The project chat uses this photo.
- `GET /:id/members`
- `POST /:id/members`, `PATCH /:id/members/:memberId`, `DELETE /:id/members/:memberId`

## Access

- `projectRoleWhereClause` scopes every query by role: BUILDER sees member projects, BD roles see their accounts' projects, CLIENT sees only its projects (`clientGate`).
- Member management needs OWNER or BD, or a project LEAD_BUILDER (`findProjectForMemberManagement`).
- `stripFieldsByRole` hides financial fields from roles without finance access.

## Layout

- `projects.service.ts` — queries, role scoping, updates (celebration + notification side effects on status/name/owner change)
- `projects.member-management.ts` — member CRUD and membership checks
- `projects-unread.service.ts`, `project-time-hours.ts` — unread counts and tracked hours
