# Notifications

In-app notifications, web push. Mounted at `/api/v1/notifications`; auth required, CLIENT allowed.

## Routes

- `GET /` — cursor-paginated list (`section`, `type`, `limit`) with `nextCursor` and `unreadCount`.
- `PATCH /read-all`, `PATCH /:id/read` (404 if not yours).
- `PATCH /conversations/:id/read` — sets the conversation read cursor and marks its notifications read; needs read access to the conversation. Optional body `{ throughSeq }` reads through the latest message at or below that `serverSeq` (by its `createdAt`) and never moves `lastReadAt` backwards; it clears only notifications for messages at or below it.
- `POST|DELETE /push/subscribe` — web push subscription.

## Code

- `notification-dispatcher.ts` — creates rows, emits over the socket, falls back to push based on `presence`.
- `push-sender.ts`, `notification-push-retry.ts` — delivery and retries (run from `cron`).
- `notification-retention.ts` — read notifications older than 30 days are deleted daily.
