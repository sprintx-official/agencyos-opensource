# Accounts Module

Account and contact management for lead/account workflows. Mounted at `/api/v1/accounts`. Team-only; everything except `/meta/*` and `/options` is restricted to OWNER, BD_MANAGER, BD and BD_INTERN.

## Routes

- `GET /` — list (filters: `status`, `direction`, `source`, `mine`, `dueBy`, `stale`, `search`, encoded `f` conditions). Response includes `stalenessBucket`.
- `GET /options` — lightweight `{ id, name, status }` list for pickers (any team role, scoped by `accountOptionsWhereClause`)
- `GET /meta/tags`, `POST /meta/tags`, `GET /meta/countries`
- `GET /:id`, `GET /:id/projects`, `GET /:id/opportunities`, `GET /:id/activity` (Quick Peek feed)
- `POST /`, `POST /quick-create` (name is the only required field)
- `PUT /:id` — full update (accepts `direction`, `nextStep`, `nextStepDueAt`, `links`)
- `PATCH /:id/next-step` — cheap next-step update for right-click actions
- `POST /:id/touches` — log a touch; auto-advances INQUIRY → CONTACTED for non-note touches
- `DELETE /:id`
- `/bulk` (`bulk.router.ts`): `PATCH /status`, `PATCH /assign`, `PATCH /tag`, `DELETE /`
- `/:id/contacts` (`contacts.router.ts`): `GET /`, `POST /`, `PUT /:contactId`, `DELETE /:contactId`
- `/:id/assignments` (`assignments.router.ts`): `POST /`, `DELETE /:userId`

## Notes

- BD Manager users can access every account without assignment.
- BD users are scoped to accounts they created or are assigned to.
- Direction is auto-inferred from source (UPWORK/FIVERR/WEBSITE/REFERRAL → INBOUND, LINKEDIN/DIRECT → OUTBOUND) only when not explicitly set; a manually chosen direction is never overwritten.
- Touches write to the shared `ActivityLog` model with `action='CONTACTED'` and `entityType='CLIENT'` (the legacy enum value is preserved).
- Staleness buckets are computed on read: `fresh` (<7d), `warm` (7–14d), `stale` (>14d), `never` (null lastContactDate).
