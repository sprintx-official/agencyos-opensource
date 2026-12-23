# Accounts

Lead and account management: Pipeline kanban, filterable list, and the account detail page.
The default `/accounts` view is the conversations-style workspace (see `account-workspace/`).

## Routes

- `/accounts` — redirects to `/accounts/workspace`.
- `/accounts/workspace/:accountId?` — workspace (`account-workspace/`).
- `/accounts/kanban` and `/accounts/list` — the `Accounts` page in `index.tsx`; the view is derived from the path (`account-views.ts`).
- `/accounts/:id` — `AccountDetail` (`account-detail.tsx`).

## Filtering

`index.tsx` composes the shared `FilterBar` / `useFilters` from `@/shared/components/filter`. Filter state
lives in the URL as `?f=` (encoded condition list) plus `q`, `page` and sort params. `filters/field-config.ts`
declares the fields, `filters/async-editors.ts` the lookup-backed editors (owner, tag, country, channel), and
`filters/legacy-migration.ts` converts old chip params into `?f=` on first load.

## Key components

- `AccountTable` — list view with inline editing, built on the shared list-kit `DataTable`.
- `AccountPipeline` — kanban of non-terminal statuses.
- `QuickPeekDrawer` — right-side peek with status stepper, key facts and activity. `J`/`K` navigate, `Esc` closes.
- `QuickAddRow` — one-field add; source prompt appears after Enter.
- `AccountFormDialog` — create/edit; `AccountSourceSection` and `AccountClassificationSection` hold the form sections.
- `BulkActionBar`, `AccountContextMenu` (right-click actions), `ReachLinksRepeater`.
- Detail tabs: `overview-tab`, `projects-tab`, `conversations-tab`, `files-tab`, `vault-tab`, `opportunities-tab/`.

## Notes

- Inbound (Upwork/Fiverr/Website) vs Outbound is inferred from source on create; a manual direction overrides it.
- Touches auto-advance `INQUIRY` to `CONTACTED` server-side for non-note kinds.
- Money renders through `<Money>` / `useMaskCurrency` so the hide-finance toggle applies.
