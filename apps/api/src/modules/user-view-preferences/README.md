# User View Preferences

Per-user saved list layouts (column order and visibility). Mounted at `/api/v1/user-view-preferences`; team members only.

## Routes

- `GET /:viewKey` — `{ data: ListViewConfig | null }`.
- `PUT /:viewKey` — body `{ config: { version: 1, columns: [...] } }` (max 100 columns); upserts.

`viewKey` must be one of the keys in `viewKeySchema` (`@agencyos/validation`); unknown keys get 400.
