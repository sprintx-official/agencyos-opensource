# Blockers

Reports of anything obstructing work, structurally lighter than tasks.

## Routes

- `/blockers` — `BlockersWorkspace` with a list/kanban toggle (kanban default) and a filter bar (assignee, team, project, status)
- `/blockers/:blockerId` — `BlockerDetailModal`, an overlay on top of the page that opened it (`state.backgroundLocation`). Closing goes back when there is a background location, otherwise to `/blockers`. Registered in `app-routes.tsx` as a second `<Routes>` block, like `/tasks/:taskId`.

`BlockersWorkspace` is also embedded in project and team-member views (`projectId` / `assignedToId` props).

## Structure

- `index.tsx` — thin composer
- `hooks/use-blockers.ts` — all queries and mutations (list, detail, lookups, stats, activity, create, edit, delete, status)
- `components/blockers-workspace.tsx` — filters, view toggle, context menu, form dialog
- `components/blocker-list-view.tsx` + `blocker-table/` — table rows, column registry, sorting, inline update hook
- `components/blocker-kanban-view.tsx` — drag between status columns
- `components/blocker-form-dialog.tsx` — create/edit modal; picking a deliverable fills its project and account, picking a project fills its account
- `components/blocker-header.tsx`, `blocker-facts.tsx`, `blocker-sidebar.tsx`, `activity-tab.tsx` — detail modal parts
- `components/blocker-context-menu.tsx` — right-click menu (open, copy link, status, delete)
- `filters/` — filter field config, async editors, lookups, conditions-to-params
- `blockers.utils.ts` — status badges, due-date urgency helpers

## State

- Query keys: `['blockers', assignee, team, project, status]`, `['blocker', id]`, `['blocker-activity', id]`, `['blockers', 'deliverable-options']`, `['blockers', 'stats', projectId]`. Reuses `['users']`, `['projects']`, `['accounts', 'select-options']`.
- The detail modal auto-saves with a 2 second debounce, flushes on unmount, and takes a per-blocker socket lock (`useBlockerLock`). A banner shows when someone else holds the lock or the socket is down.
