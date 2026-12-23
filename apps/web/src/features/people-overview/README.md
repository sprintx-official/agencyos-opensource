# people-overview

Org-wide, per-person hours utilization — rendered as a **dashboard panel** for OWNER/HR
(replaces the old Team Hours widget). Not a standalone page.

Person × day matrix: rows are people, columns are the weekdays of the selected week, and
each cell packs that day's tracked / worked / bench / leave hours plus a present/late/missed
status dot. A trailing **Total** column sums the week. Clicking any day cell opens a
full-detail drawer. A top-level role filter (All / Builder / BD / …) narrows the roster.

Mounted in `features/dashboard/operational-dashboard.tsx` via `<PeopleOverviewPanel />`.

## Structure

- `index.tsx` — `PeopleOverviewPanel`: card with title + week picker, role filter, matrix, drawer.
- `api.ts` — `usePeopleOverview(from, to)`, `usePeopleDay(userId, date)`.
- `lib/week.ts` — week range / date / hour formatting helpers.
- `components/week-picker.tsx` — prev / next / jump-to-this-week.
- `components/role-filter.tsx` — role pills with per-role counts.
- `components/overview-table.tsx` — the person × day matrix (day cells + week-total column).
- `components/day-detail-drawer.tsx` — portal drawer: attendance, time entries, work-day ledger.

All values are hours (no money), so the `<Money>` masking rule does not apply. Worked hours
are net of breaks — identical to what the Attendance feature shows.
