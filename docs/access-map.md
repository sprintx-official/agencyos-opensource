# Access map

Where access is decided, and which built-in roles pass today. "BD roles" are BD, BD Manager and BD
Intern. "Record" means the service also checks ownership, membership or sharing. Custom roles are
covered by [decision 007](decisions/007-custom-access-roles.md).

## Modules

| Module                | API (`/api/v1`)                                                                                                                                                               | Built-in roles that pass                              | Web pages                              |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------- |
| Dashboard             | `/dashboard`, `/team-lead-dashboard`                                                                                                                                          | Staff (record)                                        | `/`                                    |
| Projects              | `/projects`, `/deliverables`, `/credentials`, `/vault`, `/github`                                                                                                             | Owner, BD roles, Builder; create and delete narrower  | `/projects`                            |
| Tasks                 | `/tasks`                                                                                                                                                                      | Staff and clients (record)                            | `/tasks`                               |
| Blockers              | `/blockers`                                                                                                                                                                   | Owner, BD roles, Builder, Client to write (record)    | `/blockers`                            |
| Conversations         | `/channels`, `/dms`, `/conversations`, `/calls`, `/projects/:id/chat`, `/search`, `/gifs`, `/stickers`, `/microsoft-teams`, `/conversation-settings`, `/pinned-conversations` | Staff (record)                                        | `/conversations`, `/calls`             |
| Meetings              | `/meetings`                                                                                                                                                                   | Owner, HR, BD roles, Builder; recordings Owner and BD | `/meetings`                            |
| Calendar              | `/calendar`                                                                                                                                                                   | Owner, BD roles, HR, Builder for some writes          | `/calendar`                            |
| Files                 | `/files`, `/file-intelligence`, `/uploads`                                                                                                                                    | Staff and clients (record)                            | `/files`                               |
| Documents             | `/docs`, `/access-requests`                                                                                                                                                   | Staff and clients (record)                            | `/docs`                                |
| Activity              | `/activity`                                                                                                                                                                   | Staff (record)                                        | `/activity`                            |
| Accounts              | `/accounts`                                                                                                                                                                   | Owner, BD roles                                       | `/accounts`                            |
| Opportunities         | `/opportunities`                                                                                                                                                              | Owner, BD roles; Builder reads assigned               | `/opportunities`                       |
| Sales Channels        | `/sales-channels`, `/fiverr-dashboard`                                                                                                                                        | Owner, BD, BD Manager                                 | `/sales-channels`, `/fiverr-dashboard` |
| Portfolio             | `/portfolio`                                                                                                                                                                  | Owner, BD roles                                       | `/portfolio`                           |
| Import Chat           | `/import`, `/uploads/import-attachments`                                                                                                                                      | Owner, BD roles                                       | `/import` (dialog)                     |
| My attendance & leave | `/attendance` (own), `/leaves` (own), `/hours-sheet`, `/work-status`                                                                                                          | Staff; hours sheet sharing Owner                      | `/attendance`                          |
| Team attendance       | `/attendance` (team), `/shifts`, `/users/:id/shift`                                                                                                                           | Owner, HR                                             | `/attendance`                          |
| Leave administration  | `/leaves` (approve, allocate, deduct)                                                                                                                                         | Owner, HR                                             | `/leaves-admin`                        |
| Employees             | `/employees`, `/people-overview`, `/work-status` (review)                                                                                                                     | Owner, HR                                             | `/employees`                           |
| Assets                | `/assets`                                                                                                                                                                     | Owner, HR                                             | `/asset-management`                    |
| Hiring                | `/hiring`                                                                                                                                                                     | Owner, HR; interviewers for their own                 | `/hiring`                              |

## Reads from another module

For custom roles only. The module in the last column gets the whole answer; anyone else allowed to
call it gets only the listed fields.

| Exception                | `GET /api/v1…`                     | Who may call it             | Fields returned                      | Whole answer                          |
| ------------------------ | ---------------------------------- | --------------------------- | ------------------------------------ | ------------------------------------- |
| projects                 | `/projects`                        | Project pickers             | id, name                             | Projects                              |
| project options          | `/projects/options`                | Project pickers             | id, name                             | Projects                              |
| project members          | `/projects/:id/members`            | Project pickers             | userId, user id and name (staff)     | Projects                              |
| deliverables             | `/projects/:id/deliverables`       | Project pickers             | id, name                             | Projects                              |
| deliverables, brief      | `/projects/:id/deliverables/brief` | Project pickers             | id, name                             | Projects                              |
| account names            | `/accounts/options`                | Account pickers             | id, name                             | Accounts                              |
| employees                | `/employees`                       | Leave administration        | id, userId, user id and name         | Employees                             |
| team directory           | `/users`                           | Every custom role           | id, name, status (active staff only) | Employees, Team attendance            |
| teams                    | `/teams`                           | Every custom role           | id, name                             | nobody                                |
| teams they lead          | `/team-lead-dashboard/my-teams`    | Every custom role           | id, name                             | Dashboard                             |
| shifts                   | `/shifts`                          | Every custom role           | id, name                             | Team attendance, Employees            |
| holidays                 | `/attendance/holidays`             | Attendance, Leave, Calendar | id, name, date                       | My attendance, Team attendance, Leave |
| account project list     | `/accounts/:id/projects`           | Accounts                    | id, name                             | Projects                              |
| account opportunity list | `/accounts/:id/opportunities`      | Accounts                    | id, title                            | Opportunities                         |

Project pickers: Tasks, Blockers, Files, Documents, Meetings, Calendar, Portfolio, Import Chat.
Account pickers: those and Projects, Opportunities, Sales Channels.

Not pickers, and worth knowing:

- Attachments open only with Files or the module of the record holding them.
- Accounts reads client conversations, never team chat. It keeps its own two project totals
  (active count and fixed revenue) on account rows.
- Dashboard and Calendar are summaries and include their own projects' tasks, blockers and meetings.

## Not grantable

| Area                     | API                                                         | Roles                              |
| ------------------------ | ----------------------------------------------------------- | ---------------------------------- |
| Access roles             | `/access-roles`                                             | Owner                              |
| User role                | `/users/:id/role`                                           | Owner                              |
| Invite, status, password | `/users/invite`, `/users/:id/status`, `/users/:id/password` | Owner, HR (HR cannot touch owners) |
| Teams                    | `/teams` writes                                             | Owner                              |
| Company rules            | `/policy` writes                                            | Owner, HR                          |
| Client chat contacts     | `/client-chat`                                              | Owner, HR                          |
| Trash                    | `/trash`                                                    | Owner                              |

## Outside the request gate

| Surface                | How it is checked                                                                      |
| ---------------------- | -------------------------------------------------------------------------------------- |
| Sockets                | Token on connect; each event maps to a module in `shared/access/socket-events.ts`      |
| Collaborative editing  | Token and record access; custom roles also need Tasks or Documents                     |
| MCP                    | Personal or OAuth token; clients refused; tools filtered by role and by granted module |
| Project assistant      | Runs the requester's MCP tools; repository tools need Projects                         |
| Notifications and push | Recipients without the module are dropped                                              |
| Cron jobs              | No caller; they pick recipients by stored role and membership                          |
| Public routes          | Shared documents and files by slug, published portfolio by build key, invite and reset |
| Webhooks and feeds     | GitHub and LiveKit signatures; finance-feed and computer tokens                        |
