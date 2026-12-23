# Trash

OWNER-only view over soft-deleted records, with restore and permanent delete. Team-only.

## Routes (`/api/v1/trash`)

- `GET /` — soft-deleted accounts, projects, deliverables, tasks, docs, meetings and conversations
- `GET /:entityType/:id/children` — child records of a trashed entity
- `POST /:entityType/:id/restore` — restore (204)
- `DELETE /:entityType/:id` — permanent delete with cascades (204)

`entityType` is one of `account | project | deliverable | task | doc | meeting | conversation`; `id` must be a UUID (validated by `trash.schema.ts`).

## Errors

- Missing entity: 404.
- Permanent delete of a conversation with an active meeting schedule: 409 (`TrashServiceError`).
