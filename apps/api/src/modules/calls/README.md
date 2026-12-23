# calls

Backend for AgencyOS huddles (real-time voice/video).

## Routes

Mounted at `/api/v1/calls`. The LiveKit webhook and native-status/ringing endpoints are public (receipt-authorized); everything else is authenticated and team-only.

- `POST /webhooks/livekit` LiveKit webhook; maintains `HuddleSession` rows and emits `call:*` Socket.io events
- `GET /:huddleId/native-status`, `POST /:huddleId/ringing` receipt-authorized native acknowledgement after the system incoming-call UI is visible
- `POST /:huddleId/answering` claim an incoming call for one installation; `POST /:huddleId/busy` mark busy
- `GET /incoming`, `POST /:huddleId/decline`
- `GET /:huddleId/recipients`, `GET /:huddleId/members`, `POST /:huddleId/ring` (read access to the huddle's conversation, `assertHuddleReadAccess`)
- `GET|PUT /preferences/video-background`
- `POST /join` find-or-create the ACTIVE huddle for a conversation; returns a LiveKit JWT
- `POST /:huddleId/joined`, `/token`, `/leave`, `/end`
- `POST /:huddleId/recording`, `POST /:huddleId/recording/stop`, `GET /:huddleId/recording/playback`
- `POST /:huddleId/participants/:userId/mute`, `/remove` (moderation)

Routes from `/join` down return 503 `CALLS_DISABLED` when LiveKit is not configured.

## Gating

`isCallsEnabled` (from `calls.livekit-client.ts`) is `true` only when `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` are all set. The router is mounted and the sweeper cron is registered only when this flag is true. The API boots normally without these vars.

## Huddle lifecycle

Scheduled meeting huddles end on their own: a per-minute cron
(`endScheduledHuddlesPastEndTime`) ends ACTIVE huddles whose meeting `endTime` has passed, and
`leaveHuddle` ends the huddle once the last open session leaves — even before the scheduled end. A
participant who left without a clean `leave` (closed tab, missed webhook) can leave a session row
open, so ending also proceeds when LiveKit reports no `STANDARD` participant left in the room; the
stale sessions are closed as part of ending.
Ending a huddle closes its LiveKit room, which drops the egress template's room connection and
drives it to finalize and upload the recording. The template only emits `END_RECORDING` on a room
disconnect (see `apps/egress-template`), so the API never stops an egress out-of-band while ending
a huddle — a failed room close (room already gone, transient RPC error) must not abort an in-flight
recording. `reconcileRecordingEgresses` stops an egress that is still running once the huddle has
been ended for five minutes. Finalizing enqueues transcription. The two-minute `reconcileStaleHuddles`
sweep remains the backstop for huddles that emptied without a `leave` signal — it counts only
`STANDARD` participants, so a room held open by the egress recorder is treated as empty, and it
reconciles a huddle that had joined participants after a minute instead of the full five — and it
retries an egress that ended without a usable file
for a short window (`isWithinRecordingFinalizeRetryWindow`) before marking the recording failed and
detaching it.

## Recording

Scheduled-meeting huddles auto-record. The scheduled huddle is linked to its generated meeting and
lives in the schedule's conversation; once any participant confirms a LiveKit connection the
recording starts through the existing pipeline, whoever joined (owner, HR, or member). Channel,
project-chat, and direct huddles never auto-record, even when the conversation's
record-every-huddle setting is on.

Scheduled and manual recordings are stoppable by HR, an OWNER, or the meeting owner (whoever owns
the generated meeting / schedule). Recording also stops automatically when the huddle ends — the
last open session leaving, an explicit end, or the scheduled end-time sweep — which closes the
LiveKit room and lets the egress template finalize and upload the file.

Every recording a huddle finalizes — scheduled or ad-hoc — is auto-transcribed into
`Meeting.transcript` through the meeting transcript worker. The enqueue is a no-op when
`EXTRACTOR_URL` / `EXTRACTOR_SHARED_SECRET` are unset, so the API still boots without the extractor.
Recordings uploaded by hand still require the Generate transcript action.

## Spec

`docs/superpowers/specs/2026-05-29-calls-design.md`
