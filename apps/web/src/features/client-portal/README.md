# Client Portal

Shell for users with the CLIENT role (`client-routes.tsx`). Clients see only their own projects.

## Structure

- `client-shell.tsx`, `client-sidebar.tsx` — layout and navigation
- `components/project-filter.tsx`, `hooks/use-client-projects.ts` — project scoping
- `pages/` — tasks, blockers, files, docs, support and vault pages that wrap the matching feature workspaces

## Notes

- Clients can only open `/privacy` outside the portal routes
