# 003: Codex Runtime for @ghazi and AI Workers

**Date:** 2026-11-18
**Status:** Superseded by the Anthropic runtime (2026-11-24)

## Context

AgencyOS runs AI features that need a code-capable agent with tools: @ghazi project-chat replies, opportunity enrichment, hiring CV fill. They must not be tied to API-key billing or run inside the request-serving API process.

## Decision

Run them with the Codex CLI in a separate worker image (`apps/api/Dockerfile.worker`, entry `dist/worker-service.js`) using a ChatGPT subscription login, never an API key. The worker restores its login from the encrypted `CodexAuthState` record (bootstrap fallback `CODEX_AUTH_JSON_B64`); owners reconnect it from Settings when auth expires. Jobs flow through pg-boss. @ghazi is gated by `GHAZI_ENABLED`, posts back through `POST /api/v1/internal/ghazi/reply` guarded by `GHAZI_INTERNAL_SECRET`, answers only inside project chats, and sees project context through MCP with financials redacted.

## Consequences

- The API image stays small and boots without Codex.
- Worker features degrade independently (enrichment is gated by `ENRICHMENT_ENABLED`).
- The shared subscription login is a single point of failure; expiry shows up as worker auth errors until reconnected.
