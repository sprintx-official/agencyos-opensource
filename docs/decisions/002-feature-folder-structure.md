# 002: Feature Folder Structure

**Date:** 2026-04-04
**Status:** Accepted

## Context

Flat page files grew past 1500 lines. Merge conflicts when Claude Code works on different parts of the same file. Need clear ownership boundaries per feature.

## Decision

Frontend: `features/<name>/` with components, hooks, api, types, index.tsx, README.md.
API: `modules/<name>/` with router, service, schema, README.md.
Shared code in `shared/` only if used by 3+ features.
All files max 400 lines.

## Consequences

- Each feature is self-contained — Claude Code can work on one without reading others
- More files but each is focused and under 400 lines
- ESLint enforces the 400-line limit
- Router imports change from `./pages/*` to `./features/*/`
- API entry point imports change from `./routes/*` to `./modules/*/`
