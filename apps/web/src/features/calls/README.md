# calls

Web feature for AgencyOS huddles (real-time voice/video over LiveKit). Huddles start or join from a conversation header, show live indicators in the sidebar, post a HUDDLE_STARTED message card, and run in a separate popout window.

## Files

- `index.tsx` — public exports (`HuddleMount`, `HuddleWindowRoute`, `HuddleStartButton`, `HuddleStartedMessage`, `forceDisconnect`, `muteLocalMic`)
- `api/huddle-client.ts` — join/leave/end, token refresh, recipients, recording start/stop
- `store/huddle-store.ts` — Zustand: active huddle, participants, lobby, incoming calls, per-conversation live counts, popout presence, recording state
- `hooks/use-huddle.ts` — join/leave/end lifecycle and recording actions; re-exports runtime helpers
- `hooks/use-huddle-media-controls.ts` — mic/cam/screen-share toggles with pending state, push-to-talk mic
- `hooks/use-huddle-room-events.ts` — LiveKit room listeners, reconnect and device restore
- `hooks/use-huddle-socket-events.ts` — Socket.io call events (ended, recording, force-mute, removed) for a conversation room
- `hooks/use-active-huddle-call-events.ts` — mounts the socket events for the active call when its conversation is not open
- `hooks/use-huddle-lobby.ts`, `use-devices.ts`, `use-push-to-talk.ts`, `use-huddle-ghosts.ts`, `use-huddle-window-presence.ts`, `use-recording-started-at.ts`, `use-video-background-preference.ts`
- `lib/` — pure helpers: `huddle-runtime.ts` (module-level Room singleton), device constraints and preferences, reconnect, recording snapshot/events, popout open and presence, incoming-call state, call ring, background-video and Krisp noise filters
- `components/huddle-mount.tsx` — app-shell mount (`HuddleMount`) and popout route element (`HuddleWindowRoute`)
- `components/huddle-popout.tsx` — popout page at `/calls/window/:conversationId`; `huddle-expanded-dock.tsx` is its full call UI
- `components/huddle-dock.tsx`, `huddle-window-card.tsx`, `huddle-lobby.tsx`, `incoming-call-surface.tsx` — main-tab lobby, floating call card and incoming-call surface
- `hooks/use-huddle-window-bridge.ts` — runs in the call window: sends live call details to the main tab and obeys its control requests
- `components/huddle-controls.tsx`, `huddle-leave-control.tsx`, `huddle-settings-popover.tsx`, `huddle-device-controls.tsx`, `huddle-mic-menu.tsx`, `huddle-video-background-picker.tsx` — in-call controls
- `components/huddle-participant-tile.tsx`, `huddle-ghost-tile.tsx`, `huddle-people-rail.tsx`, `huddle-tile-context-menu.tsx`, `huddle-video.tsx`, `huddle-audio.tsx` — tiles and media
- `components/huddle-start-button.tsx`, `huddle-started-message.tsx`, `recording-card.tsx`, `huddle-thread-popover.tsx`, `huddle-meeting-workspace.tsx`, `huddle-timers.tsx`, `huddle-joining.tsx`

Env: `VITE_LIVEKIT_URL` is the fallback LiveKit URL when the API response omits one.

## Call window

The live call always runs in a separate OS window opened with `window.open` at
`/calls/window/:conversationId` (route element `HuddleWindowRoute`). The window is its own
JS context: it runs `HuddlePopout`, which calls `join()` to open its **own** LiveKit `Room`
connection (it shares the same origin, so the auth cookie + persisted user carry over). The
main tab never holds a `Room` — it shows the lobby and a floating call card driven by
`BroadcastChannel('huddle-window-presence')` (the window posts `LIVE`/`ENDED`).

## Floating call card

While a call window is open, the main tab shows a draggable WhatsApp-style card
(`huddle-window-card.tsx`): who is in the call (or ringing), muted state, timer, and buttons for
camera, mic, open call window and leave. Each `LIVE` heartbeat carries a `call` snapshot
(mic/cam/screen, start time, other people, ringing people), sent on every change and every 3s.
The card's buttons post `CONTROL` messages (`TOGGLE_MIC`, `TOGGLE_CAM`, `LEAVE`) that the call
window runs through its own `Room`. Screen share stays in the call window because the browser
only allows it from a click inside that window.

If `window.open` is blocked, `openHuddleWindowOrPrompt` shows a retry toast — the call is
never rendered inside the main tab.

## Room singleton

`use-huddle.ts` holds a module-level `let room: Room | null` (from `livekit-client`), living outside React so audio/video tracks survive re-renders. Because the call runs in the popout window, this singleton lives in that window's JS context, not the main tab. The Zustand store holds serializable state only; the `Room` object is never put in the store.

## Channel recording defaults

Project chats and regular channels expose **Record every huddle automatically** in Channel
settings. The setting follows member-management permissions and is visible but disabled for other
members. New opted-in huddles start recording after the first participant connects; the existing
in-call control can still stop the recording. DMs do not expose channel settings.

## Ringing tiles (caller's view)

When a direct-message huddle starts, the API creates a `HuddleRecipient` row (`RINGING`) for the
other participant. Project and channel huddles are passive: they create the `HUDDLE_STARTED`
timeline card and live conversation indicator, but they do not ring or create missed-call
recipients for every member. The caller's call window renders a **ghost tile** for every direct
recipient who has not yet joined, with live status:

- The popout fetches the initial snapshot via `GET /calls/:huddleId/recipients` on connect.
- The API pushes status changes over the **LiveKit data channel** (`RoomServiceClient.sendData`,
  reliable) as `{ type: 'recipient:update', userId, status }`. The popout's `Room` receives them via
  `RoomEvent.DataReceived` — the popout has no Socket.io connection, only the main tab does.
- When a recipient actually joins, they become a real LiveKit participant (identity = userId) and the
  ghost is filtered out automatically.
- No-answer: the server sweeper flips stale `RINGING` rows to `MISSED` (and cancels the receiver's
  ring); the caller's UI also flips a ghost to "No answer" client-side at the 45s mark so it doesn't
  wait on the 2-minute sweeper cadence. Declined / no-answer tiles fade out after a few seconds.

## Leave vs. End for everyone

The hang-up control offers two actions (Zoom-style):

- **Leave huddle** — the local user disconnects; the huddle stays live for everyone else. When the
  last open session closes, the API auto-ends the huddle.
- **End huddle for everyone** — only the **starter** or an **OWNER** admin sees this (chevron menu,
  with a confirm step). It calls `POST /calls/:huddleId/end` → `endHuddleForEveryone`
  (`calls.moderation.service.ts`), which ends the huddle, emits `call:ended`, and **deletes the
  LiveKit room** so every participant is force-disconnected. The others' popout windows receive
  `RoomEvent.Disconnected` with reason `ROOM_DELETED`; they post `ENDED_BY_HOST` over the presence
  BroadcastChannel so the main tab shows a "The host ended the huddle" toast (the popout itself
  closes too fast to show it).

The admin/host moderation actions (force-mute, remove, end-for-everyone) live in
`calls.moderation.service.ts`, separate from `calls.service.ts`.
