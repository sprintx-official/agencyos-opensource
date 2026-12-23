# Leaves

Leave applications use manager endorsement followed by an HR/owner decision. Admin-created approved records identify the administrator who created them on behalf of the employee.

`GET /leaves/requests/:id` is restricted to HR and owners, validates the request UUID, and returns the current request plus recorded activity for that exact employee/request pair. Activity includes the actor, timestamp, description, and available field changes. Referenced approval actor IDs are resolved through an additional name map without modifying stored changes. The endpoint does not reconstruct missing historical actions or values.

Future applications, manager decisions, HR decisions, revocations, cancellations, and approved-record edits write activity in the same transaction as the request mutation. Approved-record edits retain the original approval actor and timestamp and record the editor separately. Changes normalize dates and decimal day counts before comparison. Older admin edit logs lack field changes and are returned with `changes: null`.

Leave types, default quotas, short-leave limits, the leave year and the manager step are company rules (`../policy/README.md`).

## Routes (`/api/v1/leaves`, all authenticated)

| Route                                                                             | Access                                                               |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `GET /balance?year`, `GET /my-requests?status`, `POST /apply`, `POST /:id/cancel` | the employee, own requests                                           |
| `GET /inbox?status`, `GET /inbox/meta`                                            | managers (their reports' unendorsed queue); HR/OWNER see all         |
| `POST /:id/manager-approve`, `POST /:id/manager-reject`                           | the employee's manager                                               |
| `POST /:id/approve`, `POST /:id/reject`                                           | final decision: HR/OWNER (service enforces)                          |
| `GET /requests?filters`, `GET /requests/:id`, `GET/PUT /allocations`              | HR/OWNER                                                             |
| `POST /admin/approved`, `PATCH /admin/approved/:id`                               | HR/OWNER, creates or edits an approved leave on an employee's behalf |
| `GET /deductions?userId`, `POST /deductions`, `DELETE /deductions/:id`            | HR/OWNER, cuts days from a balance without marking attendance        |
| `POST /:id/admin-cancel`, `POST /:id/revoke`, `DELETE /:id` (cancelled only)      | HR/OWNER                                                             |

Leave deductions (`leave_deductions`) are counted as used days for their type in the calendar year or anniversary period that contains their `date`. They never create attendance records, so they don't appear in who's-out, or attendance day counts. HR uses them for policy cuts such as one Annual leave after three Short leaves in a month.

Query and body input is validated with `validate(...)`; leave domain errors map to 404/403/409/400 via `LeaveError`.

Pure/mocked history tests can run without a database:

```sh
DATABASE_URL=postgresql://test:test@127.0.0.1:1/leave_test node ../../node_modules/vitest/vitest.mjs run src/modules/leaves/__tests__/leave-history.test.ts src/modules/leaves/__tests__/leave-admin-history.test.ts src/modules/leaves/__tests__/leave-details-router.test.ts
```

Run this command from `apps/api`. The older integration tests require an isolated database and must not run against development or production data.

## Employment anniversary allocations

Each leave period starts on the employee’s joining date or a later anniversary. The next anniversary starts a new period. For February 29 joiners, use February 28 in non-leap years. HR sets the allocation for each period. Approved paid leave is counted by date, including the portion of an existing request that overlaps each period.

The leave year can also be switched under Settings → Company rules, which overrides the variable below.

1. Deploy the anniversary allocation migration with `LEAVE_ANNIVERSARY_ENABLED` unset.
2. Open **Employees → Leave → Leave balances** for the employee or select them under **Leaves → Allocations**. Choose a date within the opening period. Verify their joining date in the HR profile if no period appears.
3. For each leave type, enter the period’s total entitlement and verify **Used**. Adjust it when the recorded paid leave differs from the intended opening usage. **Remaining** is total entitlement less used.
4. Set `LEAVE_ANNIVERSARY_ENABLED=true` on the API once HR has verified the opening balances. After the switch, requests crossing an anniversary need to be split. Resolve any pending requests that cross the new boundary before enabling the setting.

`GET /leaves/balance` uses the current company date. Pass `asOf=YYYY-MM-DD` to read the period and short-leave usage for a specific date, or `year=YYYY` to read the previous calendar-year allocation. HR and owners can stage or edit anniversary allocations through `GET /leaves/anniversary-allocations?userId&asOf` and `PUT /leaves/anniversary-allocations`. Saves use the exact `periodStart` returned by the read endpoint.
