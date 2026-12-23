# 005: The API applies migrations on start

**Status:** Accepted

## Context

Schema changes need to reach a deployment without a manual step that can be forgotten.

## Decision

The API image runs `prisma migrate deploy` before starting the server.

## Consequences

What you merge is what runs against the database. Review generated SQL before merging, and back up before destructive migrations.
