# Dashboard

Home page at `/`. Picks a view by role.

## Views

- Team leads (leading at least one team, not OWNER or HR): `TeamLeadDashboard` from `features/team-lead-dashboard`
- Everyone else: `OperationalDashboard`
- Sales roles on desktop also get a `DashboardSwitcher` with an Operational / Fiverr tab (Fiverr navigates to `/fiverr-dashboard`)

## OperationalDashboard

Greeting plus role-specific panels from `GET /dashboard/stats` (`api.ts`, `useDashboardStats`):

- OWNER and HR: `PeopleOverviewPanel` (from `features/people-overview`)
- OWNER: `UnfinishedDeliverablesPanel`; other roles: `UpcomingDeadlinesPanel`
- BUILDER: `HoursPanel` (from `features/hours-sheet`) and `UpcomingMeetingsPanel`
- BD and BD_MANAGER: `FiverrLeadsPanel`, opening `DashboardOpportunityDetail`
- All non-HR roles: `RecentBlockersPanel`

HR does not fetch dashboard stats.

## Notes

- `StatCard` lives in `shared/components/stat-card.tsx`
