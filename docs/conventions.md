# AgencyOS — Coding Conventions

The rules we hold ourselves to in this codebase. ## File layout

- **Frontend features** — `apps/web/src/features/<name>/` with `components/`, `hooks/`, `api/`, `types/`, `index.tsx`, `README.md`.
- **API modules** — `apps/api/src/modules/<name>/` with `router.ts`, `service.ts`, `schema.ts`, `README.md`.
- **Shared code** — only promote to `shared/` (`apps/web/src/shared/` or `apps/api/src/shared/`) when used by **3+ features**. Two callers is a coincidence, three is a pattern.
- **Cross-app contracts** — request/response types in `packages/types`, Zod schemas in `packages/validation`.

## File naming

All source files are **kebab-case**:

```
# Correct
login.tsx
team-management.tsx
error-handler.ts

# Wrong
Login.tsx
TeamManagement.tsx
errorHandler.ts
```

Config files at the repo root keep their tool-defined names (`tsconfig.json`, `vite.config.ts`, `prisma.config.ts`, etc.).

## File size

Max **400 lines** per file. If a file is approaching the cap, split by responsibility before you add more — don't push past it and then refactor "later".

## API module pattern

Router / service / schema separation, enforced by `.claude/rules/api.md`:

- **Router** — route definitions, middleware wiring. No business logic. No Prisma calls.
- **Service** — business logic and Prisma queries. No `req` / `res` objects. Pure functions over inputs.
- **Schema** — Zod schemas used by the `validate` middleware. The schema is the contract; the router enforces it.

Always validate request input with the Zod middleware. Log with Pino — never `console.log` in API code.

## Frontend pattern

- **API calls** — TanStack Query. No raw `axios` in components.
- **Client state** — Zustand stores under `shared/lib/`.
- **Toasts** — Sonner (`toast.success(...)`, `toast.error(...)`).
- **Page entry points** — `index.tsx` is thin: compose components, wire query/router. No inline business logic.

## Interaction patterns

- **Prefer right-click context menus over modals.** Especially for list-row actions.
- **Hover toolbars are acceptable for chat actions** (react, reply, pin, edit, delete) — but pair them with a right-click context menu offering the same actions so the discovery surface is the same.
- **Avoid bottom drawers / sheets** unless the action is a multi-step form.

## Money rendering

All money values in JSX must go through one of the per-user finance-mask helpers in `apps/web/src/shared/components/money.tsx`:

- `<Money amount={...} />` — for plain JSX
- `<Mask>$1,234</Mask>` — for prebuilt strings
- `useMaskCurrency()` / `useMaskText()` — for TanStack table cells, accessors, anywhere a hook is legal

Never call `formatCurrency(...)` or use template-literal `` `$${amount}` `` directly in JSX — that bypasses the per-user hide-finance toggle.

For TanStack-table cells that need a string accessor, extract a small cell component so `useMaskCurrency()` is called from a component body (not from the cell callback, where hooks aren't legal).

## Comments

Default to **zero**. Add a comment only when removing it would actively confuse the next reader — a hidden constraint, a surprising unit, a real workaround. One line, never paragraphs.

```ts
// Good — non-obvious business rule
// Inactive users keep read access for 30 days (legal requirement)
if (daysSinceDeactivation < 30) { ... }

// Bad — restates the code
// Check if user is active
if (user.status === 'ACTIVE') { ... }
```

Specific rules:

- **No JSDoc on internal functions.** Only on exports from `packages/*`.
- **No section banners** (`// ── Foo ──`, `/* === Helpers === */`).
- **No commented-out code.** Delete it; git has the history.
- **Tool/LLM-facing docs** go in the `description` field of the schema, not above it.
- **TODOs require name and date**: `// TODO(name 2026-04-04): reason`. Untagged TODOs get removed.

## Code reuse

Before writing anything, check `packages/types`, `packages/validation`, `shared/`, and existing feature folders. If you write it a second time, refactor it into a reusable piece. If you write it a third time, you missed step one.

## Dependencies

- **No new dependencies without asking.** Check the package's `socket.dev` risk score first.
- **Don't modify** auth/JWT logic, R2/storage integration, or Socket.io setup without asking.
- **Prefer pinning vulnerable transitives via `pnpm.overrides`** over `auditConfig.ignoreGhsas`. The override actually fixes it; the ignore just hides it. The `pnpm.auditConfig.ignoreGhsas` list in the root `package.json` is the current, known exception for advisories with no fixable path — don't add to it without asking.

## Database

- **Always migrate via** `pnpm db:migrate:dev`. Never `db:push`.
- **No raw SQL `DELETE` / `DROP`** without asking the user first.
- **New columns** must be nullable OR have a default. No required columns added to tables with existing rows.
- **Review migration SQL** before committing. The API image runs pending migrations on container start.

## Pre-commit

Husky runs lint, type-check, dead-code detection (`pnpm knip`: unused files, exports, types and duplicate exports — config in `knip.json`), build, supply-chain audit, and lockfile integrity on every commit. **Do not bypass with `--no-verify`** unless explicitly authorized — fix the underlying issue instead.

## Tests

Tests exist and run: **Vitest** for `apps/api`, `apps/web` and `packages/*`. They run in CI and pre-commit as configured — keep the existing suite passing, and delete tests that only exist to keep dead code alive.

New tests are not required for every change (owner preference; type-check, build and manual smoke testing are the baseline). Bug fixes in tricky logic (permissions, money, sync, date/time) should get a regression test. Scope tests tightly to the change; don't assert mocks, constants or copy.

## Code rules

- Comments default to none; add one line only for a hidden constraint or a workaround. No commented-out code, no section banners.
- TODOs carry a name and date: `// TODO(name 2026-01-01): reason`.
- API: routers hold no business logic or Prisma calls; services take no Express `req` / `res`; validate input with the Zod `validate` middleware; log with Pino.
- API workers and crons that depend on an external service gate on its env var, so the API boots without it.
- Web: server state goes through TanStack Query, client state through Zustand, toasts through Sonner.
- Money in JSX renders through `<Money>`, `<Mask>`, `useMaskCurrency` or `useMaskText` so the hide-finance toggle applies.
- No native `<select>`; use the app's select and combobox components.
- Prefer right-click context menus over modals.
