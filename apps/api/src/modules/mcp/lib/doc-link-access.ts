import { prisma } from '../../../shared/lib/prisma'
import { bdWhereClause } from '../../accounts/accounts.service'
import type { ToolContext } from '../mcp.tool-wrapper'
import { projectScopeWhere } from './project-workspace-access'

export interface DocLinkTarget {
  accountId?: string
  projectId?: string
  deliverableId?: string
}

export async function canLinkDoc(
  ctx: Pick<ToolContext, 'userId' | 'role'>,
  target: DocLinkTarget,
): Promise<boolean> {
  if (ctx.role === 'OWNER') return true
  if (target.accountId) {
    const account = await prisma.account.findFirst({
      where: { ...bdWhereClause(ctx.userId, ctx.role), id: target.accountId, deletedAt: null },
      select: { id: true },
    })
    if (!account) return false
  }
  const project = { deletedAt: null, ...projectScopeWhere(ctx) }
  if (target.projectId) {
    const found = await prisma.project.findFirst({
      where: { id: target.projectId, ...project },
      select: { id: true },
    })
    if (!found) return false
  }
  if (target.deliverableId) {
    const deliverable = await prisma.deliverable.findFirst({
      where: { id: target.deliverableId, deletedAt: null, project },
      select: { id: true },
    })
    if (!deliverable) return false
  }
  return true
}
