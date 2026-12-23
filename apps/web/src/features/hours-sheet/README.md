# Hours Sheet

Weekly hours grid used by the dashboard (`HoursPanel`).

## Structure

- `api.ts` — weekly hours (own or another user), viewable users, shares, CSV export
- `components/hours-panel.tsx` — week navigation, person selector, export
- `components/weekly-hours-grid.tsx`, `hours-summary-card.tsx` — grid and totals
- `components/share-popover.tsx` — OWNER shares a person's hours with another user

## Notes

- OWNER can view anyone; other users see themselves plus people shared with them
