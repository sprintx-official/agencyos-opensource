# Fiverr Dashboard

Fiverr lead, pipeline and revenue dashboard at `/fiverr-dashboard`.

## Structure

- `index.tsx` — KPI strip, inbox volume, geography, pipeline, revenue and team sections
- `use-fiverr-dashboard.ts` — queries against the Fiverr dashboard endpoints
- `components/` — `fiverr-kpi-strip`, `fiverr-drilldown-panel` (account or opportunity rows), `pipeline-analysis`, `revenue-analysis`, `revenue-drilldown-panel`, `team-performance`, `inbox-volume-chart`

## Notes

- Date filters are URL state (`use-dashboard-filters.ts`); row mutations come from `shared/hooks/use-dashboard-shared.ts`
