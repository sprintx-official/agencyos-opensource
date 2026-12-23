# Sales Channels

Channels leads come from (profiles, gigs, outbound lists) with analytics. Gated to `SALES_ROLES`.

## Routes

- `/sales-channels` — channel table (default Active) with type, platform and status filters
- `/sales-channels/:id` — channel detail: analytics summary, chart, entries table

## Structure

- `hooks/use-sales-channels.ts` — list, detail, analytics and create/update mutations
- `sales-channel-analytics.ts` — date range presets and query params
- `components/` — `channel-row`, `create-channel-modal`, `edit-channel-modal`, analytics (`analytics-bar-chart`, `analytics-date-range`, `analytics-entries-table`, `analytics-draft-row`, `analytics-date-cell`, `analytics-entry-form`)

## Notes

- Summary, chart and entries table share one date range; all-time uses the unbounded endpoints
- Entries are logged from the draft row above the saved records; inline edits refresh table, chart and summary
