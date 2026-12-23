# Blockers Module

Tracks reported blockers — anything obstructing a person inside or outside a project.
Structurally a leaner sibling of the Tasks module: assignee, status, due date, project/account
links, audit log, real-time + Web Push notifications. No kanban, priority, tags, checklist,
attachments, time tracking or recurring scheduling.

## Endpoints

Mounted at `/api/v1/blockers`. All routes require Bearer auth.

| Method | Path                   | Notes                                                                                                                                                          |
| ------ | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/`                    | List with filters: `status`, `assignedToId`, `projectId`, `accountId`, `search`. Pagination. Order: `dueDate ASC, createdAt DESC`.                             |
| GET    | `/deliverable-options` | Flat list of deliverables (id, name, projectId, projectName, accountId) the caller can see — feeds the report-blocker deliverable picker.                      |
| GET    | `/stats`               | Counts by status for the caller's visible blockers (query: `blockerStatsQuerySchema`).                                                                         |
| GET    | `/:id`                 | Full blocker incl. assignedTo / assignedBy / project / account / deliverable.                                                                                  |
| POST   | `/`                    | Roles: OWNER, BD, BUILDER. `title` + `dueDate` required; `blockerFrom` (caused-by) and `description` optional. Logs `CREATED`, fires `BLOCKER_ASSIGNED`.       |
| PUT    | `/:id`                 | BUILDER restricted to own assignments. Tracks `resolvedAt` on RESOLVED transitions. Logs `UPDATED` / `ASSIGNED` / `COMPLETED`. Re-notifies on assignee change. |
| PATCH  | `/:id/status`          | Status-only mutation.                                                                                                                                          |
| DELETE | `/:id`                 | Soft-delete. Creator + OWNER/BD only.                                                                                                                          |

## Authorization

`blockerAccessFilter(userId, role)`:

- **OWNER**: unrestricted.
- **everyone else**: assigned (`assignedToId`) OR creator (`assignedById`) OR member/creator of the linked project OR creator/assignee of the linked account (whether the blocker links the account directly or via its project).
- Mutations stay tighter than visibility: PUT — BUILDER only on blockers assigned to them; DELETE — BD via the access filter, others only their own creations.

Plus `deletedAt: null` always.

## Activity & Notifications

- Activity rows go to `ActivityLog` with `entityType: BLOCKER`. Read via the global `/activity`
  endpoint (no module-specific endpoint).
- Notifications use the shared `dispatch()`. Three types: `BLOCKER_ASSIGNED` (create / reassign),
  `BLOCKER_DUE` (cron — see `modules/cron/blocker-due-reminders.ts`), `BLOCKER_MENTIONED`
  (when referenced via `@@@@` in chat — see `shared/socket/conversation-message-handlers.ts`).
- Deep-link target: `/blockers/{id}` for all three types.

## Files

- `blockers.router.ts` — routes + auth + Zod validation.
- `blockers.service.ts` — CRUD (create/update/delete), activity logger; re-exports the list module.
- `blockers-list.service.ts` — list/stats reads, `blockerInclude`, deliverable-option list.
- `blockers.scope.ts` — `checkBlockerScope`: verifies assignee, project, account and deliverable references are valid and visible to the caller before create/update.
- `blockers.access.ts` — `blockerAccessFilter` (shared by router, references, chat mentions).
- `blockers.notifications.ts` — `notifyBlockerAssignee`, `notifyBlockerMentioned` thin wrappers.
- `blockers.chat-mentions.ts` — fan-out when a blocker is `@@@@`-referenced in chat.
