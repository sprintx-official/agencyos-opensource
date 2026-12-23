# My Desk

A personal workspace that gathers the signed-in user's own tasks, blockers, calendar
and deliverables, regardless of which project they belong to.

Opened from the `My Desk` row at the top of the conversation sidebar. The sidebar stays
mounted and only the main pane swaps, so the desk behaves like selecting a conversation.
`ClientRoutes` never mount it, so `CLIENT` never sees it.

The active tab lives in the `desk` search param (`?desk=tasks`) and defaults to `tasks`.
It cannot be `view`, which the chat tab strip already owns, and it cannot be a path
segment, because `/conversations/:conversationId?` is greedy and would read
`/conversations/desk` as a conversation id.

## Reuse

There is no chat tab and no conversation. `ProjectChatContent` cannot be reused because
it is bound to a conversation, so the desk renders `ChatViewTabs` directly and hands each
tab to the component the chat pane would have used:

- `tasks` / `blockers` — `ChatWorkspaceView` scoped with `dmUserId={me}`, which is the same
  `TasksWorkspace` / `BlockersWorkspace` a DM shows, only pointed at the current user.
- `calendar` — the personal `Calendar` feature with `embedded`, which already defaults
  `assignedTo` to `me`.
- `deliverables` — `MyDeskDeliverablesTab`, which forces an `assignee = me` condition onto
  the cross-project deliverables list.

Scoping lives on the server. `GET /deliverables` is limited to `OWNER`, `BD` and `BUILDER`
and resolves the builder scope through `projectRoleWhereClause`, and financial fields are
stripped for roles without financial access.
