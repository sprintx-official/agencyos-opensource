# Message reminders

Message reminders create regular Calendar reminder events linked to a source chat message. The context menu opens a small scheduling popover that stores only the message ID, cursor position, and eligible conversation members. Message content is never copied into or shown by the popover.

The API validates the caller and every selected internal assignee against the source conversation. Delivery uses the existing Calendar reminder job and adds exact message/thread context to the notification.

## Files

- `message-reminder-store.ts` — open state, message ID, cursor position and eligible members
- `message-reminder-eligibility.ts` — which messages can get a reminder
- `message-reminder-popover.tsx` — scheduling popover, mounted globally by `MessageActionModals`
- `api.ts` — `POST /calendar/message-reminders`
