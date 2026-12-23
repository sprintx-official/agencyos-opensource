# Cron

Scheduled jobs, registered once at startup by `startCronJobs(io)` in `index.ts` through a `job(name, expression, fn)` helper that logs failures as `{ err }` and notable results at info.

## Jobs

- Reminders: meeting, task due, blocker due, attendance checkout, calendar.
- Meetings: schedule generation (30 min), start notifications, external recording reconciliation.
- Attendance: day rollover (00:05), account activity reconcile (00:30).
- Notifications: pending push retry, read-notification cleanup, scheduled portfolio publishing.
- Calls (when LiveKit is configured): stale huddle sweeper, scheduled huddle end-time sweep.
- Integrations: Teams sync when configured.

## Env gates

Teams config, LiveKit and external-recording config. The pending-push job needs the Socket.io server instance.
