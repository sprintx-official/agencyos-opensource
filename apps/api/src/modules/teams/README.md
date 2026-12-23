# Teams

Owner-managed named groups of users: one team lead + a roster of members. Teams are used to
filter Tasks, Blockers, and Meetings by team in the assignee filters — a team resolves to
**lead + all members** at query time.

## Routes (`/api/v1/teams`)

| Method | Path   | Access            | Purpose                      |
| ------ | ------ | ----------------- | ---------------------------- |
| GET    | `/`    | any authenticated | List teams (lead + members)  |
| POST   | `/`    | OWNER             | Create a team                |
| PUT    | `/:id` | OWNER             | Update name / lead / members |
| DELETE | `/:id` | OWNER             | Soft delete (`deletedAt`)    |

Reads are open to every authenticated user (everyone can filter by team); writes are OWNER-only.
Lead and members must be ACTIVE, non-CLIENT users.

## Filter resolution

`getTeamMemberIds(teamId)` returns `[teamLeadId, ...members.userId]` and is the single source of
truth reused by the Blockers (`assignedToTeamId`) and Meetings (`participantTeamId`) list filters.
Tasks filter client-side and expand teams via the same lead+members shape from `GET /teams`.

## Filter value convention

Frontend assignee dropdowns encode a team selection as `team:<uuid>` (plain user IDs stay bare
UUIDs). Param/predicate builders branch on the `team:` prefix.
