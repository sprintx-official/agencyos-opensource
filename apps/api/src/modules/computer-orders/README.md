# Computer orders

A per-user mailbox that lets Claude anywhere (for example Claude in a Google Meet call, through the AgencyOS MCP connector) hand work to Claude Code on the user's own computer. The computer only ever polls out, so nothing on it is exposed.

## Flow

1. MCP `send_to_my_computer` stores a `ComputerOrder` (`PENDING`, expires after 15 minutes if nobody picks it up).
2. The Mac add-on (`services/mac-bridge`) long-polls `GET /api/v1/computer-orders/next?waitSeconds=25`. The oldest live pending order is claimed atomically (`WORKING`) and returned; `{ data: null }` when nothing arrived in time. If the poll's connection closes after a claim, the order goes back to `PENDING`.
3. The add-on pushes the order into the running Claude Code session as a channel event. When Claude finishes, it calls `report_order`, which posts `POST /api/v1/computer-orders/:id/result` with `{ status: 'done' | 'failed', result }`. Only `WORKING` orders can be finished (409 otherwise).
4. MCP `get_my_computer_orders` reads status and result; `cancel_computer_order` cancels a still-pending order.

## Auth

Routes take a PAT with the `computer:receive` scope, created in Settings with "For the Mac add-on only". That scope cannot be combined with any other scope and is not offered over OAuth, so the token on the computer cannot read AgencyOS data and MCP tokens cannot pick up orders. Orders are always scoped to the token's user.

"Online" in MCP results means a `computer:receive` token was used in the last 90 seconds (its `lastUsedAt`); the add-on polls every 25 seconds.
