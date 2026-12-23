# System design

## Components

```mermaid
flowchart LR
  subgraph Clients
    Web[apps/web SPA]
    Bridge[services/mac-bridge]
    MCP[MCP clients]
  end

  subgraph Server
    API["apps/api<br/>REST, Socket.io, Hocuspocus<br/>cron and pg-boss workers"]
    DB[(PostgreSQL)]
    Extractor[services/file-extractor]
  end

  R2[(S3 / R2 storage)]
  LiveKit[LiveKit server and egress]
  Egress[apps/egress-template]
  Attendee[Attendee recorder]
  Ext[Anthropic, Microsoft Graph, GitHub,<br/>SMTP, Web Push]

  Web -->|REST, WebSocket| API
  Bridge -->|polls orders| API
  MCP -->|OAuth or token| API
  API --> DB
  API --> R2
  API -->|shared secret| Extractor
  Extractor --> R2
  Web <--> LiveKit
  API --> LiveKit
  LiveKit --> Egress
  LiveKit --> R2
  API --> Attendee
  API --> Ext
```

## Applications and packages

- `apps/api` is one Node process serving REST under `/api/v1`, Socket.io, the optional collaboration server, node-cron jobs and pg-boss workers. `apps/api/src/index.ts` is the composition root.
- Each API feature is a module in `apps/api/src/modules/<name>/` (router, service, README).
- `apps/web` is a static SPA. Features live in `apps/web/src/features/<name>/`; server state uses TanStack Query and client state Zustand.
- `packages/types` and `packages/validation` are the contract: the API and web app import the same types and Zod schemas.
- `apps/egress-template` is a small page that LiveKit egress loads in a headless browser to lay out call recordings.

## Data model

The schema is `apps/api/prisma/schema.prisma`; migrations are in `apps/api/prisma/migrations/`.

| Domain        | Main models                                                                       |
| ------------- | --------------------------------------------------------------------------------- |
| Identity      | `User`, `Team`, `TeamMember`, `UserInvite`, `PersonalAccessToken`, `OAuthClient`  |
| Sales         | `Account`, `AccountContact`, `Opportunity`, `SalesChannel`                        |
| Delivery      | `Project`, `ProjectMember`, `Deliverable`, `Task`, `Blocker`, `TimeEntry`         |
| Conversations | `Conversation`, `ConversationMember`, `Message`, `Attachment`, `Huddle`           |
| Knowledge     | `Doc`, `DocShare`, `RichTextRevision`, `AttachmentExtraction`, `VaultEnvironment` |
| Meetings      | `Meeting`, `MeetingSchedule`, `ExternalMeetingRecording`, `CalendarEvent`         |
| HR            | `AttendanceRecord`, `LeaveRequest`, `Holiday`, `EmployeeHrProfile`, `Candidate`   |
| Content       | `PortfolioEntry`                                                                  |
| Agents        | `AssistantThread`, `AgentRun`, `ComputerOrder`                                    |

A project belongs to an account, and deliverables belong to a project. Messages from all chat types share the `Message` and `Conversation` models. File bytes live in object storage; the database holds metadata.

## Authentication and authorization

- Passwords are hashed with bcrypt. Login and password reset are rate limited.
- Access tokens are JWTs (`JWT_ACCESS_EXPIRY`, default 15 minutes) sent as `Authorization: Bearer`.
- Refresh tokens (default 7 days) are an httpOnly, `SameSite=Strict` cookie.
- Socket.io connections present the access token in the handshake and the user must be active.
- Roles are enforced on the server per route; clients are additionally restricted by a client gate.
- The API is also an OAuth 2 server for MCP clients, and accepts personal access tokens.
- Machine endpoints use their own secrets or signatures: LiveKit and GitHub webhooks and the extractor shared secret.

## Real time

Socket.io carries chat, presence, typing, edit locks and live updates; each user joins a `user:<id>` room. With `COLLABORATION_ENABLED` or `TASK_COLLABORATION_ENABLED`, a Hocuspocus (Yjs) server on the same HTTP server handles collaborative editing.

## Background work

**Queue workers (pg-boss, stored in PostgreSQL):**

| Queue                                                                           | Starts when             |
| ------------------------------------------------------------------------------- | ----------------------- |
| File extraction, `meeting.transcribe`, `hiring.resume.extract`                  | Extractor configured    |
| `ghazi.reply`, `import.parse`, `import.commercial-review`, `hiring.resume.fill` | `ANTHROPIC_API_KEY` set |

**Company rules** (`apps/api/src/shared/lib/policy.ts`): API modules, cron jobs and MCP tools read one effective-dated rule set from memory. See [decision 006](decisions/006-company-rules.md) and the [rule list](../apps/api/src/modules/policy/README.md).

**Cron jobs** (`apps/api/src/modules/cron/index.ts`): meeting, calendar, task and blocker reminders; meeting schedule generation; push retries; notification retention; account activity reconcile; scheduled portfolio publishing; attendance rollover and checkout reminders. Teams sync, huddle sweeps and recording reconciliation run only when their integration is configured.

Cron jobs run in every API process, so run a single API instance unless you have checked each job for concurrent execution.

## Integrations

| Integration                | Used for                                | Gate                                 |
| -------------------------- | --------------------------------------- | ------------------------------------ |
| S3-compatible storage (R2) | Files, uploads, recordings              | Required (`R2_*`)                    |
| SMTP                       | Invites, password reset, email          | Required (`SMTP_*`)                  |
| File extractor             | OCR, document and audio text            | `EXTRACTOR_URL`                      |
| Anthropic                  | Assistant, import parsing, form filling | `ANTHROPIC_API_KEY`, `GHAZI_ENABLED` |
| LiveKit                    | Calls and recording                     | `LIVEKIT_*`                          |
| Attendee                   | Meeting recorder bot                    | `ATTENDEE_*`                         |
| Web Push                   | Notifications and incoming calls        | `VAPID_*`                            |
| Microsoft Graph            | Teams, careers mailbox                  | `MICROSOFT_*`                        |
| GitHub App                 | Repository context                      | `GITHUB_INTEGRATION_ENABLED`         |
| Giphy                      | GIF picker                              | `GIPHY_API_KEY`                      |

## Deployment shape

`apps/api/Dockerfile` builds the API and runs `prisma migrate deploy` before starting. The web app is a static build. `docker-compose.yml` runs only the file extractor.
