import type { ToolContext } from '../mcp.tool-wrapper'
import { hasMcpAccess } from './project-workspace-access'

export function canUseComputerTools(ctx: Pick<ToolContext, 'role' | 'scopes'>): boolean {
  return (
    hasMcpAccess(ctx.role) &&
    ctx.scopes.includes('bd:read') &&
    !ctx.scopes.includes('bd:redact-finance')
  )
}
