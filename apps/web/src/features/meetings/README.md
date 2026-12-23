# Meetings

Meeting management with recording playback, transcripts, recurring schedules and detail pages.

## Routes

- `/meetings` — list with URL-backed tabs (upcoming, past, transcripts, videos, schedules)
- `/meetings/:id` — lifecycle-aware detail for upcoming and completed meetings
- `/meetings/watch/:id` — legacy redirect to the canonical detail URL (`LegacyMeetingRedirect`)

## Key Components

- `index.tsx` — list page: tabs, filters, pagination, add menu
- `MeetingDetailPage` — picks `UpcomingMeetingDetail` (agenda, attendees, logistics, Join, workspace) or `CompletedMeetingContent` (recording, transcript, details, attendees)
- `MeetingFormDialog` / `MeetingScheduleFormDialog` — create one-time or recurring meetings with Repeat and edit an existing series. `MeetingSchedulesView` and `MeetingScheduleMonthView` show schedules and no-meeting days.
- `QuickRecording`, `ExternalRecordingControls` — send/stop/retry the recording bot for Teams, Zoom and Meet links
- `CompletedMeetingRecording` — player and manual upload; `meeting-recording-upload.ts` does the R2 multipart upload through `conversations/lib/multipart-upload.ts`
- `CompletedTranscriptEditor`, `CompletedTranscriptPanel`, `TranscriptBody` — transcript display, search and edit
- `MeetingWorkspace` — agenda checklist and notes for a live meeting
- `api.ts` — all meeting REST calls; `hooks/use-meeting-lookups.ts` — users, clients, projects, contacts

## Notes

- Supports manual recordings up to 50 GB and auto-transcripts
- Manual uploads require the R2 bucket to allow cross-origin `PUT` with `Content-Type` and expose
  `ETag`
- Meeting search covers titles, session labels, clients, projects, and participant names.
- List and video views support URL-backed client, project, type, platform, participant, and date filters.
- Manual meeting create/edit captures team members, client contacts, and external participants.
- Teams, Zoom and Meet detail pages include recording bot status and send/stop/retry controls
  for meeting managers, including a right-click menu. Completed imports refresh existing
  recording playback and transcript data. External service setup is documented in
  `services/meeting-recorder/README.md`.

Meetings also includes “Record a meeting now” for OWNER/BD users. Paste a supported join link and send the bot without completing the meeting form. The request automatically creates an editable meeting entry with a provisional one-hour duration. Configuration must be enabled before submission; repeated network retries reuse the same meeting and recording attempt.

Both recording send controls poll aggregate recorder availability every five seconds. Busy capacity disables sending and displays “Recording bot is busy with another meeting. Try again when it finishes.” A raced server rejection preserves the link and updates the inline message. Stop and import retry remain usable, and sending is disabled if availability cannot be checked.

If a recording request may have committed but its response was lost, **Check recording request** reuses the original UUID to recover its meeting and Stop controls even while busy. Changing the link cannot use this recovery exception to send a second bot.
