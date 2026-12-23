# team-lead-dashboard

Team-scoped dashboard data for **team leads**. A lead may be a `BUILDER`, so this module
never calls the role-gated org-wide endpoints (`/deliverables`, `/hours-sheet/team`,
`/attendance/team`). Every endpoint is gated to a team the caller actually leads (or `OWNER`)
via `assertLeadsTeam`, and all queries are scoped to that team's members and projects.

Mounted at `/api/v1/team-lead-dashboard`.

## Endpoints

| Method | Path            | Purpose                                                                                                                                                                                                                                                        |
| ------ | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------------ |
| GET    | `/my-teams`     | Teams the caller leads (`teamLeadId = userId`, not deleted), with members. Drives Team-tab visibility + the multi-team selector.                                                                                                                               |
| GET    | `/deliverables` | Active deliverables (status ∉ COMPLETED/CANCELLED) in any team project, with effective deadline `internalDeadline ?? realDeadline ?? endDate` before the period end (overdue surfaced), nearest-first. Includes project/account/assignee.                      |
| GET    | `/projects`     | Projects the team's members belong to (not deleted), filtered by `status=all                                                                                                                                                                                   | active | completed`and`memberId`. |
| GET    | `/tasks`        | Open tasks (status ≠ DONE) assigned to a team member, due before the period end (overdue surfaced), nearest-first. Includes priority/project/assignee.                                                                                                         |
| GET    | `/blockers`     | Blockers tied to team members/projects in the period, filtered by `status` and `memberId`. Visibility follows the blockers module scope for the caller.                                                                                                        |
| GET    | `/summary`      | KPI counts for the period: deliverables due, overdue deliverables, open tasks, high-priority tasks, hours tracked, capacity %.                                                                                                                                 |
| GET    | `/hours`        | Per-member tracked hours for the period, grouped by role — same `TeamHoursDay`/`TeamHoursUserRow` shape the owner `TeamHoursTable` renders.                                                                                                                    |
| GET    | `/attendance`   | Team attendance for the period. Discriminated by `period`: `{ day, daily: TeamDailyDTO }` / `{ week, weekly: TeamWeeklyDTO }` / `{ month, monthly: TeamMonthlyDTO }`. Reuses `attendance.team.service` scoped to members.                                      |
| GET    | `/work-status`  | Work-status review queue for the team on `date` (reuses `work-status.service.listReviewQueue`), optionally narrowed by `memberId`.                                                                                                                             |
| GET    | `/meetings`     | Meetings in the period with any team member as attendee, nearest-first. Queried directly (not via `listMeetings`, whose role gate would over-restrict a BUILDER lead).                                                                                         |
| GET    | `/capacity`     | `{ estimatedHours, availableHours, headroom, percent, unestimatedCount, workingDays }`. numerator = Σ `timeEstimate` of member tasks due in the period (all statuses); denominator = `teamSize × 8 × workingDays`. Weekend / 0 working days → `percent: null`. |

Widget endpoints (except `/my-teams`) share the query `?teamId=&period=day|week|month&date=<ISO>&memberId=` (list endpoints also take `status`) and the `teamScope` guard (`assertLeadsTeam` → 403). `memberId` (optional) narrows member-scoped widgets to one user; deliverables stay team-project-scoped.

`getTeamDaily`/`getTeamWeekly`/`getTeamMonthly` in `attendance.team.service` take an optional `userIds[]` roster filter; this module passes the team's member ids. Hours + attendance bucket time by **UTC** calendar day, so the period window is built in UTC to match.

## Service helpers

- `assertLeadsTeam(userId, role, teamId)` — allow if `OWNER` or the user leads a non-deleted `teamId`; else throws `TeamAccessError` (→ 403).
- `getMyLeadTeams(userId)` — teams led by the caller.
- `getTeamMemberIds(teamId)` — `[lead, ...members]` (re-exported from `teams.service`).
- `range(period, date)` / `workingDays(period, date)` — `day | week | month` window + Mon–Fri count.
