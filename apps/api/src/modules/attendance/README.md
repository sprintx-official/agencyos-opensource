# Attendance

Per-user check-in/out, BRB/Back with office/remote location per segment.
HR/OWNER team views (Daily/Weekly/Monthly) and missed-checkout fix flow.

The time zone, working days, grace period and reminder timing are company rules (`../policy/README.md`). A shift with a blank grace period follows the company one.

Files:

- `attendance.router.ts` — routes under `/api/v1/attendance` (self, team views for HR/OWNER, HR edits, leave marks); mounts the tracking and yearly sub-routers
- `attendance-tracking.router.ts` / `attendance-tracking.service.ts` — HR/OWNER tracking preference
- `attendance-yearly.router.ts` / `attendance-yearly.service.ts` / `attendance-yearly.ts` — `GET /attendance/year` (own report, or any employee for HR/OWNER)
- `attendance.service.ts` — check-in, break, check-out and `getMyByDate`
- `attendance.self.service.ts` — own week/month views
- `attendance.team.service.ts` — HR/OWNER daily/weekly/monthly aggregations
- `attendance.hr.service.ts` / `attendance.hr.helpers.ts` — HR fix operations with activity log
- `attendance.chat-status.service.ts` — public presence badge for `GET /attendance/users/:userId/today-status`
- `attendance-holidays.service.ts`, `attendance.monthly.ts`, `attendance.aggregate.ts`, `daily-summary.ts` — pure/reporting helpers
- `shift.router.ts` / `shift.service.ts` — `/api/v1/shifts` (list for everyone; manage for HR/OWNER)

Company holidays are stored in Holiday with a 1 or 0.5 day allowance and optional employee IDs (empty means everyone). Employee reports query only applicable holidays and expose name/day allowance without recipient IDs. Monthly and yearly calculations credit scheduled days only. HR/owner monthly reports include HR employee codes and approved overlapping leave details for the browser export; the existing team route authorization applies.

User.attendanceTracked defaults true. HR/OWNER may GET /attendance/tracking and PATCH /attendance/tracking/:userId with a boolean attendanceTracked. Changes record actor and before/after in ActivityLog. Team roster predicates require tracking enabled, including when explicit user IDs are requested. This preference affects team report visibility across all dates; self-service attendance endpoints are unchanged.
