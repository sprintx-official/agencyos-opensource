# Finance Feed

Read-only feed for an external finance app. Finance's receivable form lists recent deliverables here so it can pre-fill client, project, amount and dates.

## Auth

`Authorization: Bearer agos_pat_*` — the token needs the `finance:read` scope **and** must belong to an OWNER. Owners mint it from Settings → Access tokens with "Finance app access" ticked.

## Endpoints

- `GET /api/v1/finance-feed/deliverables?q=&limit=` — newest first, non-deleted deliverables of non-deleted projects. `q` matches deliverable, project or account name. `limit` 1–100, default 50. Money fields are numbers.
