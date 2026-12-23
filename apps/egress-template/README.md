# @agencyos/egress-template

Custom LiveKit egress **recording template**. The LiveKit egress recorder loads
this static page in headless Chrome, joins the huddle room as a hidden
subscriber, and the resulting MP4 is the composite of what this page renders.

## Why it exists

LiveKit's default egress template records **video tracks, not participants** —
a participant with their camera off publishes no video track, so they never
appear in the recording. This template iterates the room's participants and
renders a **colored-initials tile** for camera-off participants (mirroring the
in-call view in `apps/web` `huddle-expanded-dock.tsx`), so recordings show
everyone who was in the call. Audio for all participants is rendered (and thus
captured) regardless of camera state.

## Contract with the egress recorder

The recorder appends `url`, `token`, `layout` query params and watches the
Chrome console:

- `START_RECORDING` — emitted once subscribed video frames are decoding, once an
  audio track is subscribed, or after a short fallback delay even with no media
  (an all-muted room must still record). See `lib/use-recording-room.ts`.
- `END_RECORDING` — emitted automatically on room `Disconnected`. See
  `lib/egress-helper.ts` (`setRoom`).

These markers and the param contract are an inlined port of
`@livekit/egress-sdk` (LiveKit, Apache-2.0) pinned to egress **v1.9.1**, which
matches the deployed `livekit/egress:v1.9` image. Keep them in sync if the
egress image is upgraded.

## Wiring

The API points egress at this template per-recording via `customBaseUrl`, gated
by the `EGRESS_TEMPLATE_URL` env var in `apps/api`
(`calls.livekit-client.ts` → `startRoomComposite`). Unset → LiveKit's default
template (camera-off participants invisible). Set → this template.

## Local preview (no egress)

```
pnpm --filter @agencyos/egress-template dev
# then open with a real room ws url + a participant/recorder token:
# http://localhost:5180/?url=<wss://livekit...>&token=<jwt>&layout=speaker
```
