# Pinned Conversations

Per-user pinned conversation list. Cross-device — synced server-side.

- GET /api/v1/pinned-conversations Returns string[] of conversation IDs (most-recent-pin first)
- POST /api/v1/pinned-conversations/:id Pin (idempotent — upsert)
- DELETE /api/v1/pinned-conversations/:id Unpin

No permission check on the conversation itself: pinning a conversation a user can no longer access is a no-op visually (the conversation simply won't appear in their list).
