# Hiring

OWNER/HR-only hiring module. `/hiring` has five top tabs that swap panels in place:
**Candidates**, **Interviews**, **Job Openings**, **Positions**, **Questions**. The active tab is
synced to the `?tab=` search param. `/hiring/candidates/:id` is the candidate detail page
(`CandidateDetailPage`, exported from `index.tsx` next to `HiringPage`).

## Layout

- `index.tsx` — exports `HiringPage` and `CandidateDetailPage`.
- `candidate-detail-page.tsx` — candidate detail shell (details, interviews, remarks, questions, resume tabs).
- `components/hiring-page.tsx` — tab shell; renders the active panel.
- `components/candidates/` — list/kanban panel, form drawer, resume fill, `table/` (configurable grid
  with persisted columns, inline editing, finance-masked salary cells) and `detail/` (candidate detail parts).
- `components/interviews/` — interviews panel/table, scheduling, reschedule, cancel, feedback and responses.
- `components/careers-email/` — HR/OWNER workflow for reviewing careers inbox messages and creating candidates.
- `components/job-openings/`, `components/positions/`, `components/questions/` — list, detail and form UIs.
- `api.ts`, `interviews-api.ts`, `careers-email-api.ts`, `resume-api.ts` — TanStack Query hooks (key root `['hiring']`).
- `types.ts` — re-exports the DTOs/enums from `@agencyos/types`.

## Notes

- Salary values render via `<Money>` / `useMaskCurrency` so the hide-finance toggle applies.
- `jobCode` (JO-YYYY-NNN) is server-generated and shown read-only.
- Careers email rows represent messages, not attachments. HR selects the resume when an
  email has multiple supported attachments. Failed inline previews require an explicit
  downloaded-file review confirmation before candidate creation is enabled.
- The careers-email list supports selecting visible rows for partial-success bulk creation
  or AgencyOS-only dismissal. Duplicate rows are filtered by the API before rendering.
- Bulk creation skips preview, so each CV is downloaded from Microsoft once and uploaded to
  R2 once. Individual review downloads the CV for preview and again when creation persists it.
