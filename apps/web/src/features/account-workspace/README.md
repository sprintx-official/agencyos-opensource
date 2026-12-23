# Account Workspace

Default `/accounts` view: a conversations-style sidebar of accounts beside a tabbed pane for the
selected account.

## Routes

- `/accounts` → redirects to `/accounts/workspace`
- `/accounts/workspace/:accountId?` — the workspace; the active tab lives in `?tab=`
  (`overview`, `tasks`, … or `conv:<conversationId>`)

Kanban (`/accounts/kanban`), List (`/accounts/list`) and the standalone detail page
(`/accounts/:id`) are unchanged.

## Sidebar

`use-account-sidebar` pages `GET /accounts?sort=lastActivityAt&order=desc` with `useInfiniteQuery`
(Load more, 30 per page). Rows are avatar + name + a red dot when any conversation on the account
has unread messages. `hasUnread` is opt-in via `withUnread=1` — computing it costs roughly a
second on the accounts list, and Kanban and List don't use it, so they must not pay for it.

`Account.lastActivityAt` is denormalized: bumped by `touchAccountActivity` at the message, task,
meeting, opportunity, doc and account-edit write paths, and reconciled nightly by the
`reconcileAccountActivity` cron so a missed write path self-heals.

## Tabs

`account-tabs.ts` builds the tab list: external conversations first (most recent first), then
internal project chats, then the fixed sections. Conversation tabs past the fifth collapse into an
overflow menu. Every tab body reuses an existing component — conversation tabs render
`ConversationDetailPane`, sections render the same components the account detail page uses. Only
`AccountMeetingsTab` and the account-scoped `TasksWorkspace` are new.

The fixed sections include Teams, which renders the account-scoped `TeamsPanel` from `features/microsoft-teams`.

Tasks roll up through the hierarchy: `accountId` OR `project.accountId` OR
`deliverable.project.accountId` (`tasks.account-scope.ts` on the API).
