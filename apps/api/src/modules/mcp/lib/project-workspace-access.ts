import { MCP_BLOCKED_ROLES, MCP_PROJECT_WORKSPACE_ROLES, hasRole } from '@agencyos/types'
import { prisma } from '../../../shared/lib/prisma'
import { projectRoleWhereClause } from '../../projects/projects.service'
import { makeError } from '../mcp.errors'
import { HR_TOOL_NAMES, canUseHrTools, isHrWorkspace } from './hr-access'
import type { ToolContext } from '../mcp.tool-wrapper'

export const PROJECT_WORKSPACE_TOOL_NAMES: ReadonlySet<string> = new Set([
  'get_my_projects',
  'get_project_members',
  'get_messages',
  'search_messages',
  'get_tasks',
  'get_docs',
  'get_doc',
  'search_docs',
  'create_doc',
  'update_doc',
  'append_to_doc',
])

const PROJECT_WORKSPACE_ONLY_TOOL_NAMES: ReadonlySet<string> = new Set(['get_my_projects'])

export function hasMcpAccess(role: string): boolean {
  return !hasRole(role, MCP_BLOCKED_ROLES)
}

export function isProjectWorkspace(ctx: Pick<ToolContext, 'role'>): boolean {
  return hasRole(ctx.role, MCP_PROJECT_WORKSPACE_ROLES)
}

export function toolVisibleTo(name: string, ctx: ToolContext): boolean {
  if (!hasMcpAccess(ctx.role)) return false
  if (HR_TOOL_NAMES.has(name)) return canUseHrTools(ctx)
  if (isHrWorkspace(ctx)) return false
  if (isProjectWorkspace(ctx)) return PROJECT_WORKSPACE_TOOL_NAMES.has(name)
  return !PROJECT_WORKSPACE_ONLY_TOOL_NAMES.has(name)
}

export function denyAccountScope(ctx: ToolContext, accountId: string | undefined) {
  if (!isProjectWorkspace(ctx) || !accountId) return null
  return makeError('access_denied', 'Use projectId or deliverableId; accounts are not available')
}

export function projectScopeWhere(ctx: Pick<ToolContext, 'userId' | 'role'>) {
  if (isProjectWorkspace(ctx)) return { members: { some: { userId: ctx.userId } } }
  return projectRoleWhereClause(ctx.userId, ctx.role)
}

export async function isProjectMember(userId: string, projectId: string | null): Promise<boolean> {
  if (!projectId) return false
  const project = await prisma.project.findFirst({
    where: { id: projectId, deletedAt: null, members: { some: { userId } } },
    select: { id: true },
  })
  return !!project
}
