# Calendar

Timeline aggregation and personal calendar events (reminders, time blocks). Mounted at `/api/v1/calendar`, team members only (clients are blocked by the router gate).

## Routes

- `GET /timeline?start&end&sources&assignedTo&showCompleted&projectId` merges meetings, deliverable deadlines, task due dates, reminders, time blocks and interviews (`calendar.sources.ts`, `calendar-meetings.ts`). With `projectId` it verifies project access, scopes meetings/deadlines/tasks to the project and drops sources with no project link.
- `GET /availability` busy blocks for up to 10 users over at most 31 days: `{ [userId]: [{ start, end }] }`, nothing else. Built from timed sources only (meetings attended, TIME_BLOCK events, interviews as interviewer).
- `POST /message-reminders` OWNER, BD roles, HR, BUILDER: reminder pinned to a chat message.
- `GET /events/:id`, `POST /events`, `PUT /events/:id`, `DELETE /events/:id` (soft delete) for reminders and time blocks; writes are limited to OWNER, BD roles and HR.
