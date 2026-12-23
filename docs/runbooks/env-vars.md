# Environment variable reference

Built from `process.env.*` / `import.meta.env.*` usage in `apps/api/src` and `apps/web/src`. `.env.example` is the starting template, but this list is the source of truth. "Gates" means the feature stays off (the API still boots) when the variable is unset.

## API (`apps/api`)

### Core

| Variable                                                                      | Purpose                                                    |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `DATABASE_URL`                                                                | PostgreSQL connection string (required)                    |
| `JWT_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRY`, `JWT_REFRESH_EXPIRY` | Auth tokens                                                |
| `PORT`                                                                        | Listen port (default 4000)                                 |
| `NODE_ENV`, `LOG_LEVEL`                                                       | Runtime mode, Pino level                                   |
| `FRONTEND_URL`                                                                | Web origin for CORS, sockets, OAuth redirects, email links |
| `COLLABORATION_ENABLED`, `TASK_COLLABORATION_ENABLED`                         | Gate the Hocuspocus collaborative editing server           |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`               | Outbound email (Nodemailer)                                |
| `GIPHY_API_KEY`                                                               | Gates the chat GIF picker                                  |

### Storage and file intelligence

| Variable                                                                    | Purpose                                                                                          |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT` | Cloudflare R2 (file storage, backups, recordings)                                                |
| `EXTRACTOR_URL`, `EXTRACTOR_SHARED_SECRET`                                  | **Gates** extraction workers and call/meeting transcription; points at `services/file-extractor` |

### Calls and meetings

| Variable                                                                                                                  | Purpose                                                                            |
| ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`                                                                    | **Gates** calls and huddles                                                        |
| `EGRESS_TEMPLATE_URL`                                                                                                     | URL of the deployed `apps/egress-template` page for recordings                     |
| `ATTENDEE_API_URL`, `ATTENDEE_API_KEY`, `ATTENDEE_RECORDING_ORIGINS`, `ATTENDEE_BOT_NAME`, `ATTENDEE_MAX_CONCURRENT_BOTS` | **Gates** the external meeting recorder; see `services/meeting-recorder/README.md` |
| `MEETING_TRANSCRIPT_VOCABULARY`                                                                                           | Extra vocabulary for transcription                                                 |

### Notifications

| Variable                                                 | Purpose            |
| -------------------------------------------------------- | ------------------ |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | **Gates** web push |

### Integrations

| Variable                                                                                                                                                                               | Purpose                                       |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `MICROSOFT_TENANT_ID`, `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`                                                                                                                | Microsoft Graph (Teams, hiring mailbox)       |
| `MICROSOFT_CAREERS_MAILBOX`                                                                                                                                                            | Careers mailbox read by hiring                |
| `TEAMS_CALLBACK_URL`, `TEAMS_TOKEN_STORE_KEY`                                                                                                                                          | Teams OAuth callback and token encryption key |
| `GITHUB_INTEGRATION_ENABLED`                                                                                                                                                           | **Gates** the GitHub App integration          |
| `GITHUB_APP_ID`, `GITHUB_APP_SLUG`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_APP_PRIVATE_KEY_B64`, `GITHUB_WEBHOOK_SECRET`, `GITHUB_TOKEN_STORE_KEY`, `GITHUB_CALLBACK_URL` | GitHub App credentials                        |
| `OAUTH_ISSUER`                                                                                                                                                                         | Issuer URL for the MCP OAuth server           |

### Portfolio (marketing site)

| Variable                       | Purpose                                                              |
| ------------------------------ | -------------------------------------------------------------------- |
| `PORTFOLIO_PUBLIC_API_KEY`     | When set, public portfolio routes require header `x-portfolio-key`   |
| `WEBSITE_DEPLOY_HOOK_URL`      | Cloudflare Pages deploy hook triggered on publish; empty disables it |
| `PORTFOLIO_MIGRATION_ACTOR_ID` | Owner user id used by the import CLIs                                |

## Branding and first admin

| Variable                                                              | Purpose                                                                |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `AGENCY_NAME`, `VITE_AGENCY_NAME`                                     | Company name in assistant prompts and the web app (default `AgencyOS`) |
| `VITE_SUPPORT_EMAIL`, `VITE_PORTFOLIO_SITE_URL`, `VITE_ALLOWED_HOSTS` | Privacy contact, portfolio site, `vite preview` hosts                  |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`                             | First admin, read by `pnpm db:seed`                                    |

## AI workers (run inside the API process)

| Variable            | Purpose                                                                  |
| ------------------- | ------------------------------------------------------------------------ |
| `ANTHROPIC_API_KEY` | Anthropic API key; @ghazi (Opus 5.5), import parsing and CV fill need it |
| `GHAZI_ENABLED`     | **Gates** @ghazi; `true` to enqueue and process replies                  |
| `GHAZI_USER_ID`     | Optional override of the seeded Ghazi system user                        |

## Web (`apps/web`, build-time `VITE_*`)

| Variable                                                        | Purpose                                                               |
| --------------------------------------------------------------- | --------------------------------------------------------------------- |
| `VITE_API_URL`                                                  | API base including `/api/v1` (default `http://localhost:4000/api/v1`) |
| `VITE_LIVEKIT_URL`                                              | LiveKit server URL for calls                                          |
| `VITE_VAPID_PUBLIC_KEY`                                         | Public half of the VAPID key for web push                             |
| `VITE_COLLABORATION_ENABLED`, `VITE_TASK_COLLABORATION_ENABLED` | Enable collaborative editing in the client                            |
