# 007: Custom access roles act as a built-in role, one module at a time

**Status:** accepted

## Context

Access was decided by eight fixed roles, checked in several hundred places. Owners need roles of
their own that open a chosen set of modules, without weakening any existing check.

## Decision

- The built-in roles stay, cannot be edited or deleted, and behave as before. A user has one role:
  built-in, or custom (stored as `BUILDER`, the least privileged staff role, plus `accessRoleId`).
- A custom role is a unique name plus `View` or `Manage` per module. The modules are defined once in
  `packages/types/src/access.ts`; the API gate, sockets, MCP, sidebar, command palette, route guards
  and admin page derive from it.
- One gate, inside `authenticate`, maps each signed-in route to its module
  (`apps/api/src/shared/access/module-routes.ts`). A granted request runs as the module's built-in
  role (`actsAs`), so the existing role checks and record scoping apply unchanged. A custom role
  never sees more than that built-in role does.
- Default is deny. A route without a rule is refused, and a test fails until it has one.
- **View** allows reads only. **Manage** allows whatever the acting role may do.
- **Owners only:** managing roles, assigning custom roles, user roles and invitations to custom
  roles. Never grantable: user administration, teams, client chat contacts, company rules, trash.
- No request can make the last active owner stop being one. Nobody can change their own role.
  Clients stay in the client portal and cannot be given a custom role.
- A role in use cannot be deleted until its people and pending invitations are moved elsewhere.
- `access_role_events` records who changed what, and when.
- The stored role is held in memory and reloaded on every change, so it applies to the next request
  whatever the access token says. The user's sockets and editing sessions are dropped and the page
  reloads.

## Acting roles

| Acts as | Modules                                                                                                            | Records seen                      |
| ------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------- |
| Builder | Dashboard, Projects, Tasks, Blockers, Conversations, Meetings, Calendar, Files, Documents, Activity, My attendance | Own and member projects only      |
| BD      | Accounts, Opportunities, Sales Channels, Portfolio, Import Chat                                                    | As a business developer sees them |
| HR      | Team attendance, Leave administration, Employees, Assets                                                           | As HR sees them                   |

## Sign-in details

Only an owner may set the password or change the sign-in email of an account that has a custom role.
A custom role can never change anyone else's sign-in email. Built-in roles are unchanged.

## View only

The server refuses the write. The web app also removes the control: a control is marked
`data-manage="<module>"` (hidden) or `data-manage-value="<module>"` (readable, not usable), and one
function, `mayManage` in `shared/lib/access.ts`, decides for all of them. Drag and drop and editors
ask the same function. A new control needs the mark. Nothing changes for built-in roles. Opening a
project's chat may create its empty conversation, so a viewer is allowed that one `POST`.

## Reads from another module

A picker may need another module's list. Such a role gets ids and names of the records it may
already pick, and is refused the full list, the details and related data.
`shared/access/lookups.ts` holds every exception, and [the access map](../access-map.md) lists them.

## Consequences

- A new module or route needs a rule, or custom roles are refused.
- The state is per process. Another API instance picks a change up within 30 seconds.
- A Builder-based module cannot do what only BD or Owner can, such as creating a project.
