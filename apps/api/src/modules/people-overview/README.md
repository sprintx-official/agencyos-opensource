# people-overview

Read-only, org-wide per-person hours utilization for OWNER/HR. Aggregates three
otherwise-separate subsystems into one person-by-person view.

## Endpoints

Guard: `authenticate` + `requireRole('OWNER', 'HR')`.

- `GET /api/v1/people-overview?from=YYYY-MM-DD&to=YYYY-MM-DD`
  One row per active non-OWNER/non-CLIENT user, with weekly totals plus a `daily` array
  (one cell per day in the inclusive range) for the inline day strip.
- `GET /api/v1/people-overview/day?userId=…&date=YYYY-MM-DD`
  Full detail for one person on one day: attendance record, time entries, work-day ledger.
  404 if the user is not on the roster.

## Numbers (reused formulas, no new definitions)

| Field           | Source module                     | Formula                                                    |
| --------------- | --------------------------------- | ---------------------------------------------------------- |
| tracked         | hours-sheet (`time_entries`)      | Σ `hours` on the day                                       |
| worked          | attendance (`aggregate()`)        | Σ segment `netMs` (office+remote), breaks excluded → hours |
| bench           | work-status (`work_day_statuses`) | `approvedBenchHours`                                       |
| leave           | work-status (`work_day_statuses`) | `approvedLeaveHours`                                       |
| daysPresent     | attendance                        | days with `netMs > 0`                                      |
| lateDays        | attendance                        | Σ `isLate`                                                 |
| missedCheckouts | attendance                        | count of `MISSED_CHECKOUT` + `NO_SHOW`                     |

This module owns no writes; it reuses `attendance.aggregate`, `attendance.toDTO`, and the
`work_day_statuses` shape. If those formulas change, this view follows automatically.
