# assets

HR/OWNER-only inventory of company assets (laptops, monitors, access cards, …) and
their assignment history. Mounted at `/api/v1/assets`; the router gates the whole
feature with `authenticate` + `requireRole('OWNER','HR')`.

## Model

- `Asset` — the physical item. Soft-deletable. Carries a manual `serviceState`
  (`NONE` / `IN_REPAIR` / `RETIRED`).
- `AssetAssignment` — append-only history. One episode = one row: **assign**
  INSERTs a row (`returnedAt` null), **return** UPDATEs that open row. At most one
  open row per asset (partial unique index `asset_assignments_one_active`). Not
  soft-deletable — history is permanent.

## Computed status

`status` is never stored — it is derived from `serviceState` + whether an active
assignment exists:

```
RETIRED        if serviceState === 'RETIRED'
IN_REPAIR      else if serviceState === 'IN_REPAIR'
ASSIGNED       else if an active assignment exists
AVAILABLE      otherwise
```

## Rules

- **Assign** is allowed only when status computes to `AVAILABLE`. Otherwise 409.
- **IN_REPAIR** keeps the active assignment (assignee retained).
- **RETIRED** auto-closes any open assignment inside a `$transaction`.
- `assignedById` / `returnedById` are always the logged-in actor — never the body.
- **Delete** is a soft-delete and is blocked (409) while an assignment is active.
- Duplicate `serial` and a second active assignment both surface as 409 via P2002.

## Security

This module never creates or updates `User` rows — it only reads users and writes
`asset` / `asset_assignment` rows. A unit test asserts no `prisma.user`
create/update/upsert happens across the service paths.

## Routes

| Method | Path                   | Purpose                                          |
| ------ | ---------------------- | ------------------------------------------------ |
| GET    | `/`                    | List (filters: retired/status/type/assigneeId/q) |
| GET    | `/by-user/:userId`     | Assets a user currently holds                    |
| GET    | `/:id`                 | Detail + full assignment history                 |
| POST   | `/`                    | Create                                           |
| PATCH  | `/:id`                 | Update fields                                    |
| POST   | `/:id/images`          | Upload up to 8 images (multipart `images`)       |
| DELETE | `/:id/images/:imageId` | Remove one image                                 |
| POST   | `/:id/assign`          | Assign to a user                                 |
| POST   | `/:id/return`          | Return the active assignment                     |
| POST   | `/:id/service-state`   | Set NONE / IN_REPAIR / RETIRED                   |
| DELETE | `/:id`                 | Soft-delete                                      |
