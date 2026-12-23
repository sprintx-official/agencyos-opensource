# Ghazi Project Assistant

Ghazi is an env-gated PROJECT_CHAT agent that runs on Claude Opus 5.5 via the Anthropic API in a pg-boss worker inside the API process and posts replies directly into the project chat. Tools run in-process with the same MCP tool filtering and finance redaction as before.

Env:

- `ANTHROPIC_API_KEY`: required; the API logs and skips the AI workers when it is missing.
- `GHAZI_ENABLED`: set to `true` to enqueue and process `ghazi.reply` jobs.
- `GHAZI_USER_ID`: optional override for the seeded system user id. Defaults to `0a9b1c2d-0000-4000-8000-000000000001`.

For source-related project-chat triggers, Ghazi plans context from exactly the bound project and
records the triggering member as the audit actor. The member does not need a personal GitHub
connection. Source is staged through the shared disposable workspace, while the existing
finance, platform, PII, attachment, mention, and fact-check safeguards remain unchanged.

Ghazi is read-only on tasks. It cannot create or update tasks, and it no longer detects client
requests automatically — every task, including `BUG` and `CLIENT_REQUEST`, is created manually by
a team member. Its PAT only carries `bd:read` and `bd:redact-finance`.

Ghazi only answers inside project chats, where every member sees the reply.
