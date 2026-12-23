# Work Status

Daily work-day status per person (working, on leave, bench, ...) and the bench-request workflow that lets builders declare idle time and leads or HR review it. Mounted at `/api/v1/work-status`. Team-only.

## Routes

- `GET /me/today`, `GET /me?date=YYYY-MM-DD` — caller's status for a day (synced on read)
- `POST /bench-requests` — declare bench for yourself
- `PATCH /bench-requests/:id/review` — approve or reject (team lead of the member, OWNER or HR; see `canReviewBenchRequest`)
- `POST /team-bench` — add a bench entry for a team member
- `POST /bulk/preview`, `POST /bulk/confirm` — bulk bench for a team (preview rows, then confirm; scopes resolved by `resolveBulkTargetIds`)
- `GET /review-queue?teamId=&date=` — pending requests for a team (caller must lead the team or be OWNER)
- `GET /exceptions?date=` — org-wide exceptions (OWNER, HR)
- `PATCH /days/:id/override` — override a day's status (OWNER, HR)

## Access

OWNER and HR can act on anyone; a team lead can manage bench only for their own team (`assertLeadsTeam`); everyone else only for themselves. Errors from `WorkStatusError` map to 400/403/404/409.

## Layout

- `work-status.service.ts` — day sync, review queue, exceptions, overrides
- `work-status-bench.service.ts` — bench entries created on behalf of members
- `work-status-bench-list.service.ts` — read-only, org-wide bench request list (filters: status, person, date range); used by the OWNER/HR MCP tool `get_bench_requests`. It never syncs `work_day_statuses`.
- `work-status-bulk-*.ts` — bulk preview, confirm and period expansion
- `work-status-capacity.ts`, `work-status-scope.ts`, `work-status-permissions.ts` — pure helpers with tests
