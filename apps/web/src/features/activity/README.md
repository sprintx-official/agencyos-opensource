# Activity

Timeline of system activity (accounts, projects, tasks, blockers, deliverables, files, messages and more) with filters for entity type, person and date range.

## Routes

- `/activity` — Activity feed

## Structure

- `index.tsx` — page composer
- `api.ts` — `useActivityFeed` (infinite query on `GET /activity`) and `useActivityUsers`
- `components/activity-filters.tsx` — entity pills, person `SelectMenu`, date range
- `components/activity-timeline.tsx` — entries grouped by day (Today, Yesterday, date) with load more
- `entity-styles.ts` — colour and label per entity type

## Notes

- The person filter is shown to OWNER and BD roles only
- Entity types: CLIENT, PROJECT, TASK, BLOCKER, MESSAGE, FILE, MEETING, DELIVERABLE, NOTE, USER, CONVERSATION, IMPORT_BATCH
