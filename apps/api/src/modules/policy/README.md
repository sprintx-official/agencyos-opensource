# Company rules

One typed set of HR and reminder rules that the API, cron jobs, MCP tools and web app all read.

- Shape, validation and defaults: `packages/validation/src/policy.ts`
- Server read path: `shared/lib/policy.ts` (`policyOn(date)`, `currentPolicy()`, `companyParts(instant)`)
- Web read path: `apps/web/src/shared/hooks/use-policy.ts`
- Editing: Settings → Company rules (`/settings?section=rules`), OWNER and HR
- Permission check: `shared/access/policy-access.ts`

## Routes (`/api/v1/policy`)

| Route                 | Access           | Notes                                                            |
| --------------------- | ---------------- | ---------------------------------------------------------------- |
| `GET /`               | team, not CLIENT | Rules in force now, the defaults and the company date            |
| `PATCH /`             | OWNER, HR        | `{ changes, effectiveFrom? }`; today or later, never in the past |
| `GET /history`        | OWNER, HR        | Who changed what, when, from which date                          |
| `DELETE /history/:id` | OWNER, HR        | Cancels a change that has not started yet                        |

## Rules

| Rule                      | Default      | Used by                                                  |
| ------------------------- | ------------ | -------------------------------------------------------- |
| `timezone`                | Asia/Karachi | Calendar day of every check-in, job and report           |
| `workingDays`             | Mon–Fri      | People without a shift, attendance totals, team capacity |
| `standardHoursPerDay`     | 8            | People without a shift, team capacity                    |
| `defaultShiftStart/End`   | 09:00–18:00  | Prefill for shifts, attendance entries and short leave   |
| `defaultGraceMinutes`     | 20           | Shifts whose own grace is blank                          |
| `checkoutReminderHours`   | 8            | Forgotten check-out reminder                             |
| `leaveYearBasis`          | calendar     | Balances by calendar year or joining anniversary         |
| `enabledLeaveTypes`       | all four     | Leave booking, approval, marking and cuts                |
| `*LeaveQuotaDays`         | 0            | Balance when HR set no allocation for the person         |
| `shortLeaveMonthlyLimit`  | 3            | Further short leaves become half days                    |
| `shortLeaveMaxMinutes`    | 120          | Longest short leave                                      |
| `halfDaySplitTime`        | 12:00        | First or second half for a converted short leave         |
| `managerEndorsement`      | on           | Whether a request goes to the reporting manager first    |
| `meetingReminderMinutes`  | 15           | Meeting reminder job                                     |
| `meetingEarlyJoinMinutes` | 15           | Scheduled huddle join window                             |
| `taskDueReminderHours`    | 24           | Task due reminder job                                    |
| `blockerDueReminderHours` | 24           | Blocker due reminder job                                 |

`LEAVE_ANNIVERSARY_ENABLED=true` still sets the default for `leaveYearBasis`; a saved change overrides it.

## Adding a rule

Add it to the schema and `DEFAULT_POLICY`, read it with `policyOn(date)` when it judges a dated record
or `currentPolicy()` when it drives something happening now, add a field to the web `rule-fields.ts`,
and add default and changed-value tests in `__tests__/policy-effects.test.ts`.
