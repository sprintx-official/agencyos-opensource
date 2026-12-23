# Calendar

Calendar and event management. View, create, and update meetings and events with form dialogs and detail views.

## Routes

- `/calendar` — Calendar grid view

## Key Components

- `EventFormDialog` — Create/edit event modal
- `CalendarItemDetailDialog` — Click-to-view details and permitted actions for every calendar item
- `CalendarCreateDialog` — Click-to-create switcher (Meeting/Reminder) opened from an
  empty grid slot on this page and from the chat Calendar tab (`features/projects/.../project-chat`).
  Narrows to the kinds the current role can create, and skips the switcher when only one applies.

## Notes

- Events linked to meetings feature
- Normal click opens item details; right-click keeps the source-specific shortcut menu
- Uses TanStack Query mutations for create/update operations
- Toast notifications for user feedback
