import { prisma } from '../../shared/lib/prisma'
import { checkProjectAccess } from '../../shared/access/project-access'
import { bdWhereClause } from '../accounts/accounts.service'

interface BlockerScopeCtx {
  userId: string
  role: string
}

type ScopeDenial =
  | 'INVALID_ASSIGNEE'
  | 'PROJECT_FORBIDDEN'
  | 'ACCOUNT_FORBIDDEN'
  | 'INVALID_DELIVERABLE'
  | 'DELIVERABLE_FORBIDDEN'

type ScopeCheck =
  | { denial: ScopeDenial }
  | {
      denial: null
      deliverableScope: { projectId: string; accountId: string } | null
      projectScope: { accountId: string } | null
    }

export async function checkBlockerScope(
  ctx: BlockerScopeCtx,
  refs: {
    assignedToId?: string | null
    projectId?: string | null
    accountId?: string | null
    deliverableId?: string | null
  },
): Promise<ScopeCheck> {
  if (refs.assignedToId) {
    const assignee = await prisma.user.findUnique({
      where: { id: refs.assignedToId },
      select: { id: true, deletedAt: true },
    })
    if (!assignee || assignee.deletedAt) return { denial: 'INVALID_ASSIGNEE' }
  }
  let projectScope: { accountId: string } | null = null
  if (refs.projectId) {
    const project = await prisma.project.findFirst({
      where: { id: refs.projectId, deletedAt: null },
      select: { accountId: true },
    })
    if (!project) return { denial: 'PROJECT_FORBIDDEN' }
    if (ctx.role !== 'OWNER') {
      const ok = await checkProjectAccess(ctx.userId, ctx.role, refs.projectId)
      if (!ok) return { denial: 'PROJECT_FORBIDDEN' }
    }
    projectScope = { accountId: project.accountId }
  }
  let deliverableScope: { projectId: string; accountId: string } | null = null
  if (refs.deliverableId) {
    const deliverable = await prisma.deliverable.findFirst({
      where: { id: refs.deliverableId, deletedAt: null },
      select: { id: true, projectId: true, project: { select: { accountId: true } } },
    })
    if (!deliverable) return { denial: 'INVALID_DELIVERABLE' }
    if (ctx.role !== 'OWNER') {
      const ok = await checkProjectAccess(ctx.userId, ctx.role, deliverable.projectId)
      if (!ok) return { denial: 'DELIVERABLE_FORBIDDEN' }
    }
    deliverableScope = {
      projectId: deliverable.projectId,
      accountId: deliverable.project.accountId,
    }
  }
  const accountImpliedByScope =
    !!refs.accountId &&
    (projectScope?.accountId === refs.accountId || deliverableScope?.accountId === refs.accountId)
  if (refs.accountId && !accountImpliedByScope && ctx.role !== 'OWNER') {
    const acct = await prisma.account.findFirst({
      where: { id: refs.accountId, ...bdWhereClause(ctx.userId, ctx.role) },
      select: { id: true },
    })
    if (!acct) return { denial: 'ACCOUNT_FORBIDDEN' }
  }
  return { denial: null, deliverableScope, projectScope }
}
