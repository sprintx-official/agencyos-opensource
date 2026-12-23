# 006: Company rules are effective-dated changes on top of code defaults

**Status:** accepted

## Context

Grace time, working days, leave limits, reminder windows and the company time zone were constants in
several modules. Admins need to change them without a deploy, and a change must not rewrite what has
already been recorded.

## Decision

- `policy_versions` stores only what changed, who changed it, when, and the date it applies from. The
  table is append-only and is the audit trail.
- The rules for a date are the defaults with every change effective on or before that date applied in
  order. With no rows, behaviour is exactly the previous hardcoded behaviour.
- A change applies from today or later. Backdating is refused.
- Stored outcomes are never recomputed: lateness and the grace applied stay on the attendance record,
  and `isUnpaid` and `totalDays` stay on the leave request.
- Values derived on read use the rules of the date being read. A finished leave year keeps the default
  quota of its last day.
- Every API instance keeps the rules in memory, reloads after its own writes and otherwise every 30
  seconds.

## Consequences

- A change dated today also applies to check-ins later today, not to ones already recorded.
- HR editing an old check-in time recalculates that record under the rules of its date.
- Shift times and a shift's own grace period are not versioned; they behave as before.
- Changing the time zone changes which day "now" is, from the effective date on.
- With several API instances, another instance can lag by up to 30 seconds.
- Token lifetimes, rate limits, upload sizes and other security or capacity limits stay in code.
