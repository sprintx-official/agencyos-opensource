# Team

Workspace member management at `/team` (OWNER and HR).

## Structure

- `index.tsx` — page header around `TeamTab`
- `hooks/use-team.ts` — all queries and mutations (users, designations, member updates, status, password, invites, client projects, client chat contacts)
- `components/team-tab.tsx` — role filter, member table, right-click `team-context-menu`, teams sub-tab from `features/teams`
- `components/edit-member-modal.tsx` — name, email, phone, role (OWNER only), designation and shift (HR/OWNER)
- `components/invite-form.tsx` and `invite-client-modal.tsx` — invite by email; clients also pick an account and projects
- `components/manage-client-projects-modal.tsx`, `manage-client-chat-contacts-modal.tsx` — client access
- `components/set-password-popover.tsx`, `shift-pill.tsx`

## Notes

- Roles: OWNER, BD, BD_MANAGER, BD_INTERN, BUILDER, HR, CLIENT (OWNER and CLIENT invites are permission-gated)
- Role pickers use `SelectMenu`
