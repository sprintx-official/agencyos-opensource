# 001: Turborepo Monorepo

**Date:** 2026-04-04
**Status:** Accepted

## Context

AgencyOS has a React frontend, Express API, and shared packages (types, validation). Need code sharing and coordinated builds.

## Decision

Use Turborepo with pnpm workspaces. Three workspace roots: `apps/web`, `apps/api`, `packages/*`.

## Consequences

- Shared Zod schemas in `packages/validation` used by both frontend and API
- Shared TypeScript types in `packages/types`
- Single `pnpm dev` starts both apps
- Build caching speeds up incremental builds
