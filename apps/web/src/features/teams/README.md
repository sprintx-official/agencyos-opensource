# Teams

Groups of staff with a team lead, managed by owners from the Team page (`features/team`) and reused by meeting schedules to target attendees.

## Files

- `components/teams-tab.tsx` — list of teams with create, edit, delete via right-click menu (`team-context-menu.tsx`)
- `components/team-form.tsx` — name, team lead and members (only active BD, BD manager and builder users are assignable)
- `components/team-detail-modal.tsx`, `team-avatar.tsx`, `delete-team-confirm.tsx`
- `hooks/use-teams-query.ts` — `useTeamsQuery` (`GET /teams`) and `useTeamUsers`
- `hooks/use-team-mutations.ts` — create, update and delete mutations that invalidate the `teams` query

Management controls are shown to owners only; the API Teams module enforces access.
