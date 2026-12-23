# Activity

Paginated workspace activity feed read from `ActivityLog`. Team-only (clients are blocked by `clientGate`).

## Routes

- `GET /api/v1/activity` — query: `userId`, `entityType`, `entityId`, `startDate`, `endDate`, `page` (default 1), `limit` (1-100, default 25). Returns `{ data, pagination }`.

## Role scoping (`buildActivityWhere`)

- BUILDER: own activity, activity on projects they are a member of, and on opportunities assigned to them. A `userId` filter is forced to themselves.
- BD / BD_MANAGER (`isBdEquivalent`): own activity plus activity on accounts they can see (`bdWhereClause`), those accounts' projects and opportunities.
- Everyone else: unscoped.
