# Dashboard Module

Role-aware home dashboard payload. Mounted at `/api/v1/dashboard`. Team-only (clients are blocked by `clientGate`).

## Routes

- `GET /stats` — one response with: task counts by status and overdue tasks, upcoming meetings (next 7 days), recent activity (last 10), upcoming deliverables (next 30 days, not completed), unfinished deliverables (OWNER), Fiverr leads (BD, BD_MANAGER), recent unresolved blockers (last 10).

## Role scoping

- OWNER: workspace-wide for tasks, meetings, activity and blockers; also receives the unfinished-deliverables list.
- BUILDER: tasks assigned to them, meetings they attend, activity from themselves or projects they are a member of, deliverables of member projects.
- BD and BD_MANAGER: receive `fiverrLeads` (their assigned Fiverr opportunities in NEW, PURSUING, IN_PROGRESS); other widgets are not narrowed beyond the blocker rule.
- Blockers: everyone except OWNER sees only blockers they created or are assigned to.
