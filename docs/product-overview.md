# Product overview

AgencyOS runs one agency's business in one deployment. There is no multi-tenancy. Staff use the web app; clients get a restricted portal in the same app.

## Roles

Roles come from the `UserRole` enum and drive both API authorization and navigation.

| Role         | Scope                                                                       |
| ------------ | --------------------------------------------------------------------------- |
| `OWNER`      | Everything, including financials                                            |
| `BD_MANAGER` | Business development, including sales analytics and financial data          |
| `BD`         | Accounts, opportunities, sales channels, client communication               |
| `BD_INTERN`  | BD day-to-day access without sales analytics or financial data              |
| `TEAM_LEAD`  | Delivery work plus team oversight                                           |
| `BUILDER`    | Projects they belong to: tasks, blockers, deliverables, internal chat, docs |
| `HR`         | People and HR operations                                                    |
| `CLIENT`     | Client portal only                                                          |

Owners can also create custom roles under Access Roles: a name plus `View` or `Manage` per module. See [decision 007](decisions/007-custom-access-roles.md).

A per-user `hideFinance` flag additionally masks money values in the web UI.

## Modules

### Business development

- **Accounts**: prospects through active and churned clients, with contacts, assignments and tags.
- **Opportunities**: job and inquiry pipeline.
- **Sales channels and dashboards**: per-channel analytics and a Fiverr dashboard.
- **Portfolio**: content published to a marketing site through public read endpoints.

### Delivery

- **Projects, deliverables, tasks, blockers**: hourly and fixed-fee deliverables, board and list views.
- **Hours sheet**: billable hours per deliverable and project.
- **Docs**: nested rich-text docs with sharing, access requests, version history and optional live collaboration.
- **Files and vault**: project files in object storage; credentials and environment values with sharing rules.
- **Trash** (soft delete) and **activity log**.
- **GitHub**: link repositories to projects and read refs, commits and pull requests.

### Communication

- Project chat, team channels, DMs and imported client conversations, with threads, reactions, mentions, forwarding and reminders.
- Calls and huddles over LiveKit, with recording.
- Meetings with schedules, recordings, transcripts and an optional external recorder bot.
- **@ghazi**, an Anthropic-backed assistant inside project chats.
- Notifications through in-app, web push and email.

### Operations

- Teams and team-lead dashboard, asset management.

### People

- Attendance with shifts and holidays, leave, employee records and hiring.
- Company rules (time zone, working days, grace, leave limits and quotas, reminder timing) that the owner and HR change in Settings, with a history of every change.

### Developer tooling

- **MCP server**: exposes workspace data to MCP clients through OAuth or personal access tokens, scoped by role.
- **Mac bridge** (`services/mac-bridge`): delivers orders from the MCP connector to Claude Code on a user's Mac.

## Main flows

1. **Lead to project**: an opportunity is recorded, linked to an account, worked through the pipeline, then turned into a project with deliverables.
2. **Delivery**: members are added to a project, work moves through tasks, blockers surface to the client, and hours roll up to deliverables.
3. **Client collaboration**: a client user is invited, sets a password and sees only their own projects, docs, tasks, files and chat.
4. **Conversation import**: paste an external chat, map participants and attachments, and it becomes searchable history.
5. **Meeting capture**: schedule a meeting, upload a recording or send the recorder bot, then the extractor produces a transcript.
