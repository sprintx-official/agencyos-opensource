# Fiverr Dashboard Module

Fiverr-channel sales analytics. Mounted at `/api/v1/fiverr-dashboard`. Team-only; OWNER, BD and BD_MANAGER (plain BD is scoped to their own accounts via `scopeFor`).

## Routes

All accept the filter query `from`, `to`, `channelIds`, `includeExcluded` (`fiverr-dashboard.schema.ts`).

- `GET /executive-summary`
- `GET /pipeline-analysis`, `GET /pipeline-drilldown/:metric`
- `GET /revenue-analysis`, `GET /revenue-drilldown/:metric`
- `GET /team-performance`, `GET /geographic-distribution`, `GET /inbox-volume`
- `GET /drilldown/:metric` — `totalLeads | conversion | inProgress | lost | pipelineValue | avgDealSize`

Unknown drilldown metrics return 404.

## Layout

- `fiverr-dashboard.helpers.ts` — filter resolution and cohort `where` builders (inbound Fiverr accounts)
- `fiverr-dashboard.kpi.ts` — shared KPI helpers
- `services/` — one service per endpoint, with co-located tests
