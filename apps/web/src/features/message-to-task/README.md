# Message to Task

Converts eligible internal chat messages into editable task drafts.

- `message-to-task-store.ts` safely maps message text, project context, and files into task-create initial values.
- `message-to-task-eligibility.ts` limits conversion to task-creating roles and sent, regular messages.
- `message-to-task-modal.tsx` mounts the existing task creation modal from the conversion store.
- `message-action-modals.tsx` globally mounts message-driven overlays: forwarding, task conversion and the message reminder popover (`features/message-reminders`).
- `message-body-to-html.ts` converts message text and mentions into the task description HTML.
