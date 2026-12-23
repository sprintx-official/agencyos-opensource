import { BD_ROLES, type UserRole } from '@agencyos/types'

/*
 * Which roles the API would refuse, so the app does not send requests that can only 403.
 * These mirror the server's route guards, which remain the actual permission check.
 * An unknown role is allowed through and left to the server.
 */

/** Team-only endpoints (users, teams, calls) are closed to client logins. */
export const isTeamMember = (role: UserRole | undefined) => role !== 'CLIENT'

/** GET /accounts */
export const canListAccounts = (role: UserRole | undefined) =>
  !role || role === 'OWNER' || BD_ROLES.includes(role)

/** GET /projects/:id/deliverables */
export const canListDeliverables = (role: UserRole | undefined) =>
  canListAccounts(role) || role === 'BUILDER'

/** PATCH /policy */
export const canManagePolicy = (role: UserRole | string | undefined) =>
  role === 'OWNER' || role === 'HR'
