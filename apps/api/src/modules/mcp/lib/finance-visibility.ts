import { SALES_ROLES, type UserRole } from '@agencyos/types'
import type { ToolContext } from '../mcp.tool-wrapper'

export function canSeeFinance(ctx: ToolContext): boolean {
  if (ctx.scopes.includes('bd:redact-finance')) return false
  return SALES_ROLES.includes(ctx.role as UserRole)
}
