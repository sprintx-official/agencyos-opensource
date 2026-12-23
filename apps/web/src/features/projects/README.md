# Projects

Project list, project detail workspace, deliverables, and the project chat.

## Routes

- `/projects` — Projects list (search, status tabs)
- `/projects/deliverables` — Flat deliverables list across projects (OWNER/BD, see `deliverables-list/README.md`)
- `/projects/:projectId` — Project detail; tab is kept in `?tab=`

## Detail tabs

Overview · Chat · Teams · Deliverables · Docs · Vault · Blockers · Tasks (`project-detail.tsx`; clients do not see Teams).

- `OverviewTab` — project info, `HoursBurnCard`, `ProjectSidebar` (conversations, activity, recent files), `ProjectRepositoriesCard` (`github/`)
- `DeliverablesTab` — list (`ProjectDeliverableListView`) and kanban (`DeliverableKanbanView`) of the project's deliverables; `DeliverableFormDialog` creates/edits (opened from `project-detail.tsx` and the chat deliverables tab)
- `DeliverableDetail` — single deliverable: `DetailsSidebar` (`deliverable-sidebar.tsx`), `TimeEntrySection`, `DeliveryLogSection`, `DeliverableTasksSection`
- `ProjectTasksTab` / `ProjectBlockersTab` — embed the Tasks and Blockers workspaces scoped to the project
- `ProjectVaultTab` — credentials per project via `VaultCredentialForm` and `features/vault`
- Chat — `ProjectChat` (see below)

## Other components

- `ProjectFormDialog` — create/edit project
- `ProjectMembersDialog` — manage project members (shared `ShareDialog`, roles as access levels)
- Right-click menus: `DeliverableContextMenu`, `ProjectMemberContextMenu`

## Data layer

`api/` holds the TanStack Query hooks (projects, deliverables, members, time entries, deliverable tasks, files, chat, chat calendar, sidebar). Components never call `api.*` directly.

## Notes

- Deliverables default to relevance: in-progress/in-review by nearest internal deadline (real deadline fallback), then pending, then on-hold; completed/cancelled follow newest first. Column headers allow explicit sorting.
- `composer-attachments-store` (`lib/`) keeps pending chat attachments per composer scope.

## Chat view tabs

`ProjectChatContent` renders a small tab strip under the chat header when it is given
`viewTabs` (the conversations page passes it; the project detail page does not, since it
already has those tabs one level up). Only the body swaps — the header, socket and read
tracking stay mounted, so unread counts and typing keep working on every tab.

- Project chat — Chat · Tasks · Calendar · Deliverables · Docs · Blockers · Files
- DM — Chat · Tasks · Calendar · Blockers, scoped to the other member via `assignedToId`
- Channel — no strip; there is nothing to scope to

The active view lives in the `?view=` search param (`chat` clears it). Tab sets and param
parsing are pure functions in `chat-views.ts`; `useChatView` binds them to the URL. Switching
tabs closes the side panels, and the header's pinned and search actions are hidden off the Chat
tab (`chatActive`) since both act on messages.

The Files tab is project-only, since half of it is the project's file library. `ChatFilesTab`
puts four sub-tabs over one scroll area: Project files embeds `features/files`'s `Files`
locked to `projectId`, and Chat media/files/links render `MediaGrid`, `FilesList` and
`LinksList` against `GET /conversations/:id/media`.

`Files`'s `embedded` prop is what makes it fit in a tab: it drops the page `<h1>` and moves a
cut-down filter bar (`FilesFilterBar` in `compact` mode — search and sort only) into the row
that heading vacated, next to the list/grid toggle and Upload. Type, extraction, account and
project filters are hidden, as is "search inside content", which `embedded` also forces off so
a sticky setting from the Files page can't silently turn the tab into a content search.

This tab replaced the media library side panel, which showed the same Media/Files/Links against
the same endpoint from a header button. Note the tab is project-only, so DMs and channels no
longer have anywhere to browse what has been shared in them.

In a DM the Calendar tab shows a two-column day grid — your own items in full beside the other
member's busy blocks from `GET /calendar/availability`, which returns times only. In a project
chat it shows a seven-day week grid for that project's meetings, deadlines and task due dates from
`GET /calendar/timeline?projectId=`. Both views render the grid whether or not anything is
scheduled; deadlines and task due dates have no duration, so they sit in an all-day strip above the
hour rows rather than being dropped. The day grid is deliberately self-contained rather than shared
with `features/calendar`, so chat and the calendar page can evolve independently.

Clicking an empty slot opens `CalendarCreateDialog` (`features/calendar/components/`), shared with
the main Calendar page's own click-to-create. It switches between Meeting/Reminder/Schedule based
on what the current role can create, and skips the switcher entirely when only one kind applies
(e.g. a BUILDER only ever gets the reminder form). From a DM it pre-fills the other member as a
meeting attendee by passing their id and name directly — not by looking them up in the meeting
form's own `/users` fetch, which is unpaginated and does not reliably include every user.
Clicking one of your calendar items opens the same details modal used by the main Calendar page;
the other DM member's busy-only blocks remain private and non-interactive.
