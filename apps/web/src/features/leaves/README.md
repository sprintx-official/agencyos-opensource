# Leaves

Leaves Admin → Requests provides a keyboard-accessible **View details** action on every record. It opens a scrollable side drawer with the complete reason, date/time range, current status, request identity, submission actor when recorded, manager decision, HR/owner decision, and available activity history.

Historical edits show the actor and time plus readable before/after values when available. Older events explicitly identify missing field changes; absent submission actors and approval notes are shown as unrecorded. Admin-created requests identify the administrator who acted on behalf of the employee. Closing the drawer restores focus through the shared dialog layer.

The details query shares the `leaves` cache prefix so existing mutations refresh an open record. Loading failures show an inline retry action.

Leaves Admin → Leave cuts lists days HR has cut from employee balances. **Cut leave** opens a short form (employee, type, days, date, reason). Right-click a row, or use its ••• button, to undo a cut. Cuts lower the balance only and never mark a day in attendance.

The monthly Short leave limit, longest Short leave, available types and default quotas are company rules (Settings → Company rules; see `apps/api/src/modules/policy/README.md`). Past the limit a Short leave becomes a Half day.
