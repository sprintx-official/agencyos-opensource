# team-lead-dashboard

Team-scoped dashboard for **team leads**, mounted as the **Team** tab on the dashboard page
(`features/dashboard/index.tsx`) — not a standalone route. Shown only to users who lead ≥1 team
(detected via `useMyLeadTeams`). Presents the team's work, people, and load for a selectable
**Day / Week / Month** period.

All data is fed by the team-scoped API module `/api/v1/team-lead-dashboard/*`, never the
role-gated org-wide endpoints (a lead may be a `BUILDER`).

## Structure

- `index.tsx` — thin composer: header (greeting + date + team selector when >1 + member filter), period switcher, responsive `1fr / 360px` widget grid.
- `lib/period.ts` — `day | week | month` range, `‹ › Today` nav, range label.
- `hooks/` — `use-my-lead-teams` (drives Team-tab visibility) + `use-team-widgets` (one query per widget; `scopeKey`/`scopeParams` shared).
- `components/` — `period-switcher`, `popover-select`, `widget-card` shell, `skeletons`, `kpi-strip`, `portfolio-card` (Projects ⇄ Deliverables tabs + `project-row`/`deliverable-row`), `team-tasks-card`, `member-day-grid` (generic member×day table shared by Hours + Attendance), `team-hours-card`, `attendance-card`, `team-meetings-card`, `capacity-donut`.
- Hours & Attendance render through the team-owned `MemberDayGrid` (no role group headers — everyone is just a member). Meetings is the team-owned `team-meetings-card` (Upcoming/Done sections). All widgets are team-owned — no dashboard-feature component reuse.

## Widgets

KPI strip (uses the shared `StatCard` from `shared/components/stat-card.tsx`) · Portfolio (Projects ⇄ Deliverables) · Team tasks · Team capacity (donut) · Hours ·
Attendance (Day/Week/Month) · Meetings, all team-scoped. Period and member filters
scope the time-based widgets (Hours/Attendance/Tasks/Capacity/Meetings/KPIs). The **Portfolio
card is deliberately decoupled** from both — it has its own All / Not completed / Completed
status tabs (projects and deliverables are portfolio state, not period-bound activity).
