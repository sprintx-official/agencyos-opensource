# Deliverables list view

`/projects/deliverables` — a flat, sortable, server-paginated table of every deliverable
across all projects, with inline editing of every editable field. OWNER/BD only (route is
`ProtectedRoute roles={['OWNER','BD']}`; the `Projects | Deliverables` toggle in the page
header is hidden for other roles). HR can't reach `/projects/*` at all.

## Files

- `index.tsx` — page shell: title + `ProjectsViewToggle`, debounced search, filter bar,
  table, pagination.
- `list-filters/` — filter definitions for the shared `FilterBar`/`useFilters` (`@/shared/components/filter`):
  field config, async editors, lookups, and `migrateLegacyDeliverableParams` for old URL params.
- `api.ts` — `useDeliverablesQuery` (`GET /deliverables`) and `useUpdateDeliverable`
  (optimistic patch over every cached page → rollback + Sonner toast on failure; PUTs to
  the existing per-project `PUT /projects/:projectId/deliverables/:id`).
- `meta.ts` — lookup hooks for the filter dropdowns (projects, assignable users).
- `columns.tsx` — TanStack column registry. `meta` on each column carries
  `{ label, defaultVisible, defaultWidth, sortKey? }`. Default-visible: Project, Deliverable,
  Status, Assignee, Internal Deadline, Real Deadline, Budget, Order Type. All other columns
  are available via the header context menu. Everything is inline-editable except Project,
  Account, Created, Updated.
- `deliverables-table.tsx` — thin wrapper over the shared `DataTable` (`shared/components/list-kit`),
  which owns sortable headers, column resize/drag-reorder, and show/hide persisted with
  `useColumnPreferences({ viewKey: 'deliverables.list' })`.
- `cells.tsx` — inline editors (text, number, date, enum select, user select).
- `pagination.tsx` — page-number pager.
- `constants.ts` — status / billing-type / order-type option lists.

## API

`GET /api/v1/deliverables` — see `apps/api/src/modules/deliverables/` README. Returns
`{ data: DeliverableListRow[], pagination }`.
