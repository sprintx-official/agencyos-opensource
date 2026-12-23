# Assets (HR/OWNER)

HR-only feature for tracking company-owned physical assets (laptops, monitors, access cards, etc.),
assigning them to employees, and reclaiming them.

## Surfaces

- `AssetsListPage` (`/asset-management`) — Active/Retired tabs, search + status/type/assignee filters, table
  (name · type · serial · status · assignee), gallery cards, right-click context menu, "+ Add Asset".
- `AssetDetailDrawer` — opens from a row; info grid, current-assignment band, append-only assignment
  history timeline (Active/Returned), plus header and footer actions (edit, assign, return, service state, delete).
- `AssetFormDialog` — create/edit, including image upload (`sync-asset-images.ts`).

## Status model (computed server-side)

`AVAILABLE` · `ASSIGNED` · `IN_REPAIR` · `RETIRED`. Service state (`NONE`/`IN_REPAIR`/`RETIRED`) is the
only manual lifecycle field. In the UI:

- **Delete** is disabled while the asset has a current holder (`currentAssigneeId`), including an `IN_REPAIR` asset that is still assigned, matching the API's "no active assignment" rule.
- The holder action shows only when it applies: **Unassign / return** when there's a current holder, **Assign** only when `AVAILABLE`. No holder action is shown for an unassigned `IN_REPAIR` / `RETIRED` asset.

## Data

`api.ts` wraps every endpoint (`/assets` base) in TanStack Query hooks; all responses unwrap as
`.data.data`. Query keys: `['assets','list',qs]`, `['assets','detail',id]`.
Mutations invalidate the whole `['assets']` key. DTOs come from `@agencyos/types`.
