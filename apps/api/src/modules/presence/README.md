# Presence

Who is connected over Socket.io. Team members only.

## Routes (`/api/v1/presence`)

- `GET /` — `{ data: string[] }` user ids with at least one live socket right now.

## Code

- `presence.ts` — `isUserOnline`, `getUserPresence` (used to decide push vs socket delivery), `getOnlineUserIds`.
- Live updates go out as `presence:update` events from `shared/socket/presence-broadcast.ts`.
