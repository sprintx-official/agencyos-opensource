# Doc Access Requests

When a chat message references a doc the receiver can't see, the receiver clicks "Request access" on the locked card. This module handles the request lifecycle, notification fanout, and the grant/deny endpoints.

## Routes

- `POST /docs/:docId/access-requests` — receiver creates a request.
- `GET /access-requests/:requestId` — requester or grantor loads a request (404 otherwise).
- `POST /docs/:docId/access-requests/:requestId/grant` — grantor approves.
- `POST /docs/:docId/access-requests/:requestId/deny` — grantor declines.

Granting creates a `DocShare(VIEW)` and emits `doc:access-granted` to the requester's socket room.
