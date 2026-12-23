# Tasks

Task management with Kanban board and list views. Create, edit, and organize tasks by status.

## Routes

- `/tasks` — Tasks list with view toggle
- `/tasks/:taskId` — Task detail. Renders as an overlay modal (`TaskDetailModal`) on top of whichever page opened it (the opener passes `state.backgroundLocation` to `navigate`). On a cold load / shared link with no background location, the tasks list renders behind it. Closing the modal goes back (`navigate(-1)`) when there's a background location, otherwise to `/tasks`. The overlay route is registered in `app.tsx` as a second `<Routes>` block alongside the main routes.

## Key Components

- `KanbanView` — Kanban-style board with drag-drop columns
- `TaskListView` — Table-style task list with sorting
- `TaskCreateModal` — Create task modal
- `TaskDetailModal` — Full task detail workspace with a persistent sidebar rendered in a large overlay panel
- `ActivityTab` — thin wrapper over the shared `EntityActivityPanel` (`@/shared/components/entity-activity`), which owns the timeline, comments, reactions and pagination

## Data access

Components never call `api` directly: request functions live in `api.ts` and TanStack Query hooks in `hooks/` (`use-task-queries.ts`, `use-assignable-users.ts`, `use-deliverable-options.ts`).

## Notes

- Main and embedded task lists default to Relevance: in-progress/in-review tasks by nearest due date, then to-do tasks, then done tasks by newest completion (creation date fallback). Undated open tasks come last within their group. The API applies this before pagination. Select another sort field or column header for manual ordering; Relevance restores the default.
- Toggle between Kanban and list views
- Drag-drop support for status updates
- Context menu for inline actions
- Task status workflow: TODO, IN_PROGRESS, IN_REVIEW, DONE
- Activity (comments, reactions, history, pagination) is implemented by `EntityActivityPanel`; see `shared/components/entity-activity`.

## Live collaboration

Set `VITE_TASK_COLLABORATION_ENABLED=true` with the matching API flag to enable live task text.
Description, release notes, steps to reproduce, root cause, and fix details synchronize through one
task document. Collaborator presence and carets show who is editing each field. Structured fields
keep their normal saves, while title conflicts offer explicit **Keep mine** and **Use latest**
choices. Opening a task never blocks fields, properties, status changes, or comments for another
authorized user.
The presence line reports connecting, live, reconnecting, or unavailable state. Offline rich-text
changes remain in the local Yjs document and merge when the provider reconnects.

## Description version history

Authorized editors can open description history from the Description hover action, the Task **More** menu, or the description's right-click menu. The full-screen timeline shows checkpoint contributors and adjacent additions/removals; mobile navigation starts with the timeline. Only the task description is versioned—release notes and bug workflow fields remain isolated.

Revisions are retained for the task's lifetime. Restoring preserves the current description before applying the selected state and creates a new reversible revision. Read-only users do not receive history actions.

## Client bug report PDF

BUG tickets expose **Export client PDF** from the header download icon and More menu. The export opens a one-page print preview; choose **Save as PDF** with A4 paper, no margins, and browser headers/footers disabled. The preview also has a Save as PDF button for retrying after cancellation.

The report uses the current displayed task values: reproduction steps (description fallback), root cause, and fix details. Optional HTTP(S) reproduction/fix evidence links remain clickable in the PDF. DONE appears as Resolved; other statuses keep their current label. Missing narrative fields say Not documented yet. Internal comments, dates, verification, attachments, and video thumbnails are excluded. Content is fitted down to 10px; reports that still exceed one page block printing and ask for shorter text instead of clipping it.

Task descriptions reuse the document editor through `@/features/docs/editor`: slash commands, selection formatting, banners, tables, colors, toggle blocks, and references. Formatting controls appear in context rather than above the description. Description history is included in the same block/table context menus. The API reuses the document serialization schema for descriptions so collaborative saves and history restores preserve these blocks; other task fields retain their existing schemas.
