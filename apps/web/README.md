# @agencyos/web

React 19 + Vite 8 + Tailwind 4 SPA for AgencyOS. Server state via TanStack Query, client state via Zustand, routing via React Router, real-time via socket.io-client, calls via LiveKit.

## Layout

- `src/features/<name>/` — one folder per product area, each with its own README
- `src/shared/` — components, hooks and libs used by 3+ features (money helpers, `SelectMenu`, API client)
- each feature's `index.tsx` is a thin page composer

## Commands

```bash
pnpm --filter @agencyos/web dev     # vite dev server (usually via root `pnpm dev`)
pnpm --filter @agencyos/web build   # tsc -b && vite build
pnpm --filter @agencyos/web lint
npx vitest run                      # from apps/web
```

## Config

Build-time `VITE_*` variables (`VITE_API_URL`, `VITE_LIVEKIT_URL`, `VITE_VAPID_PUBLIC_KEY`, collaboration flags) are listed in `docs/runbooks/env-vars.md`. Production is served by nginx (`Dockerfile`, `nginx.conf`).

Rules: `docs/conventions.md`.
