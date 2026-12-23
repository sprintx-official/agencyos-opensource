# Deliverables module

Deliverables are units of shippable work inside a project. They carry billing info,
deadlines, assignment, revision tracking, delivery logs and time entries.

## Routers

- `deliverables.router.ts` — mounted at `/api/v1/projects`. CRUD scoped to a project:
  `GET|POST /:projectId/deliverables`, `GET|PUT|DELETE /:projectId/deliverables/:deliverableId`,
  `GET /:projectId/deliverables/brief` (paginated read-only list, any project member),
  `GET|POST /:projectId/deliverables/:deliverableId/deliveries` (delivery logs),
  `GET /:projectId/aggregates`. `requireRole('OWNER','BD','BUILDER')`; create/update/delete
  require `OWNER`/`BD`. Financial fields are stripped from responses for `BUILDER`.
  Every `:projectId` route first runs `requireProjectAccess` (router param guard, 404 when the
  caller cannot see the project).
- `deliverable-time-entries.router.ts` — same prefix:
  `GET|POST /:projectId/deliverables/:deliverableId/time-entries`, `PUT|DELETE .../time-entries/:entryId`.
- `deliverables-list.router.ts` — mounted at `/api/v1/deliverables`. `GET /` returns a flat,
  paginated, filterable, sortable list of every deliverable across all projects the caller can
  see. `requireRole('OWNER','BD')` only. Query params: `f` (base64url JSON filter conditions —
  see `deliverables-list.filters.ts`), `search` (deliverable or project name), `sort`, `order`,
  `page`, `limit` (default 50, max 100). Response: `{ data: DeliverableListRow[], pagination }`.
  Inline edits from the list view reuse `PUT /api/v1/projects/:projectId/deliverables/:deliverableId`.

## Services

- `deliverables.service.ts` — per-project queries + the shared `updateDeliverable` (handles
  `COMPLETED` transitions, completion notifications).
- `deliverables-list.service.ts` — `listAllDeliverables`: builds the cross-project `where`
  (soft-delete excluded; BD scoped via `projectRoleWhereClause`), applies filter conditions and
  search, sorts via a whitelist, paginates, and flattens `project.account` onto each row.

## Filters

- `deliverables-list.filters.ts` — `parseDeliverableFilters` (base64url → validated conditions)
  and `conditionsToWhere` (condition → Prisma `where` fragment). Field/operator shapes live in
  `@agencyos/validation` (`deliverable-filters.ts`).
