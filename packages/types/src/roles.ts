import type { UserRole } from './user'

/** Roles that may see sales analytics, sales channels, and financial data. BD interns are excluded. */
export const SALES_ROLES: readonly UserRole[] = ['OWNER', 'BD', 'BD_MANAGER']

/** BD, BD managers, and BD interns — roles whose day-to-day access mirrors one another. */
export const BD_ROLES: readonly UserRole[] = ['BD', 'BD_MANAGER', 'BD_INTERN']

/** Roles whose MCP connection only reaches their member projects' internal chat, tasks and docs. */
export const MCP_PROJECT_WORKSPACE_ROLES: readonly UserRole[] = ['BUILDER', 'TEAM_LEAD']

/** Roles whose MCP connection only reaches the attendance, leave and people tools. */
export const MCP_HR_WORKSPACE_ROLES: readonly UserRole[] = ['HR']

/** Roles the MCP endpoint refuses outright. */
export const MCP_BLOCKED_ROLES: readonly UserRole[] = ['CLIENT']

/** True when `role` is one of `allowed`. Safe with a missing role. */
export function hasRole(role: string | null | undefined, allowed: readonly string[]): boolean {
  return !!role && allowed.includes(role)
}

/** True for BD, BD managers, and BD interns. */
export function isBdEquivalent(role: string | null | undefined): boolean {
  return role === 'BD' || role === 'BD_MANAGER' || role === 'BD_INTERN'
}
