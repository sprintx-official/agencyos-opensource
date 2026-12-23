# Hours Sheet

Weekly timesheet views built from `TimeEntry` rows, plus explicit view-sharing between users. Team-only.

## Routes (`/api/v1/hours-sheet`)

- `GET /me?weekStart=YYYY-MM-DD[&projectId&accountId]` — caller's weekly grid
- `GET /viewable-users` — users whose hours the caller may view
- `GET /team?weekStart=` — org-wide grid (OWNER, HR)
- `GET /user/:userId?weekStart=` — another user's weekly grid
- `GET /export?weekStart=&weekEnd=[&userId]` — CSV download
- `GET /shares`, `POST /shares`, `DELETE /shares/:id` — manage `HoursSheetShare` grants (OWNER)

## Access (`canViewUserHours`)

- Own hours: always. OWNER: anyone.
- BD-equivalent roles: users sharing at least one project with them, scoped to those shared projects (bench data hidden); an explicit share lifts the scope.
- Everyone else: only users who explicitly shared with them.
