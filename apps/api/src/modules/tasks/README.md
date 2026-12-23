# Tasks Module

Task management, time tracking and collaboration. Mounted at `/api/v1/tasks`.

## Access

- Authenticated. Clients are read-only and only see tasks of their projects (`clientGate`).
- BUILDER users see tasks they can access via project membership or assignment; writes need `canWriteTask`.
- Every `/:id/*` sub-router except `time-entries` and `description-history` runs behind `guardTaskAccess` (404 when inaccessible, 403 on writes to read-only tasks).

## Routes

- `GET /`, `GET /kanban`, `GET /time-log-options?assignedToId=`, `GET /:id`
- `POST /`, `PUT /:id`, `PATCH /:id/status`, `DELETE /:id` (soft delete, clears running timers)
- Comments (`task-comments.router.ts`): `GET /:id/comments`, `GET /:id/comments/mentionables`, `POST /:id/comments`, `PUT /:id/comments/:commentId/reactions`, `DELETE /:id/comments/:commentId/reactions/:emoji`
- Timeline (`task-timeline.router.ts`): `GET /:id/timeline` (10 events per page, opaque cursor)
- Checklist (`checklist.router.ts`): `POST /:id/checklist`, `PUT /:id/checklist/:itemId`, `DELETE /:id/checklist/:itemId`, `PATCH /:id/checklist/reorder`
- Tags (`tags.router.ts`): `POST /:id/tags`, `DELETE /:id/tags/:tagId`
- Attachments (`attachments.router.ts`): `GET /:id/attachments`, `POST /:id/attachments` (attach an existing uploaded file), `DELETE /:id/attachments/:attachmentId` (detach)
- Time entries (`time-entries.router.ts`, not for clients): `GET|POST /:id/time-entries`, `PUT|DELETE /:id/time-entries/:entryId`
- Active timers (`active-task-timers.router.ts`, mounted under time-entries): `GET /:id/time-entries/active-timers`, `POST /:id/time-entries/timer/start`, `POST /:id/time-entries/timer/stop`. One running timer per user; stopping logs a time entry.
- Description history (`task-description-history.router.ts`): see below

## Notes

- Routers hold routes only; Prisma lives in `*.service.ts` (`checklist`, `tags`, `attachments`, `time-entries`, `active-task-timers`) and services throw `HttpError` for the global error handler.
- Supports recurring tasks (`tasks.recurring.ts`).
- Builders can only log or start timers on tasks that have both a project and a deliverable; time is logged for the task assignee only.
- Comment reactions are scoped to the current user.

## Live collaboration

Set `TASK_COLLABORATION_ENABLED=true` on the API and
`VITE_TASK_COLLABORATION_ENABLED=true` on the web app to enable collaborative task text. The API
serves authenticated Hocuspocus connections on `/collaboration` beside Socket.io without claiming
the `/socket.io` upgrade path.

One persisted Yjs document stores the task description, release notes, steps to reproduce, root
cause, and fix details as named fragments. The matching task columns remain HTML mirrors for REST,
activity, search, and email consumers. Client-role users synchronize read-only documents.
Disconnected writers merge their queued changes after reconnecting. The binary document is stored
before unload and is reloaded after an API restart; awareness is ephemeral and is never persisted.

Hocuspocus packages stay pinned to `3.4.4` for Node 20 production compatibility. Logs may include
task IDs and lifecycle errors, but never document content, Yjs updates, awareness state, access
tokens, or collaboration binaries.

## Description version history

Version history covers `Task.description` only; release notes and bug-specific collaborative fields are excluded. Current Yjs state persists with a 1.5-second debounce and 5-second maximum. Visible immutable checkpoints are created after 2 minutes idle or 10 minutes of continuous editing, deduplicated by content hash, and retained for the record's lifetime.

Each checkpoint records the effective contributors in its edit window and the latest editor, not per-word ownership. A restore first preserves the replaced state and then creates a new reversible revision. Only users with effective task edit permission can list, inspect, or restore description history.

- GET `/api/v1/:id/description-history`
- GET `/api/v1/:id/description-history/:revisionId`
- POST `/api/v1/:id/description-history/:revisionId/restore`

## Task type

`Task.type` is one of `TASK` (default), `BUG`, `CLIENT_REQUEST` or `SUPPORT`, and `GET /` accepts a
matching `type` filter. Everything created by hand defaults to `TASK`.
