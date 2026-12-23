import { prisma } from '../../shared/lib/prisma'
import { checkProjectAccess } from '../../shared/access/project-access'
import { accountOptionsWhereClause } from '../accounts/accounts.service'

interface TaskScopeCtx {
  userId: string
  role: string
}

export class TaskScopeError extends Error {
  constructor(
    public readonly code:
      | 'PROJECT_FORBIDDEN'
      | 'ACCOUNT_FORBIDDEN'
      | 'INVALID_DELIVERABLE'
      | 'DELIVERABLE_FORBIDDEN'
      | 'DELIVERABLE_CLOSED',
    message: string = code,
  ) {
    super(message)
  }
}

export async function resolveTaskScope(
  ctx: TaskScopeCtx,
  refs: {
    projectId?: string | null
    accountId?: string | null
    deliverableId?: string | null
  },
  options: { requireOpenDeliverable?: boolean } = {},
) {
  let projectAccountId: string | null = null
  if (refs.projectId) {
    const project = await prisma.project.findFirst({
      where: { id: refs.projectId, deletedAt: null },
      select: { accountId: true },
    })
    if (!project) throw new TaskScopeError('PROJECT_FORBIDDEN')
    if (ctx.role !== 'OWNER') {
      const ok = await checkProjectAccess(ctx.userId, ctx.role, refs.projectId)
      if (!ok) throw new TaskScopeError('PROJECT_FORBIDDEN')
    }
    projectAccountId = project.accountId
  }

  let deliverableScope: { projectId: string; accountId: string } | null = null
  if (refs.deliverableId) {
    const deliverable = await prisma.deliverable.findFirst({
      where: { id: refs.deliverableId, deletedAt: null },
      select: { projectId: true, status: true, project: { select: { accountId: true } } },
    })
    if (!deliverable) throw new TaskScopeError('INVALID_DELIVERABLE')
    if (
      options.requireOpenDeliverable &&
      (deliverable.status === 'COMPLETED' || deliverable.status === 'CANCELLED')
    ) {
      throw new TaskScopeError(
        'DELIVERABLE_CLOSED',
        'Tasks cannot be created in completed or cancelled deliverables',
      )
    }
    if (ctx.role !== 'OWNER') {
      const ok = await checkProjectAccess(ctx.userId, ctx.role, deliverable.projectId)
      if (!ok) throw new TaskScopeError('DELIVERABLE_FORBIDDEN')
    }
    deliverableScope = {
      projectId: deliverable.projectId,
      accountId: deliverable.project.accountId,
    }
  }

  const accountId = deliverableScope?.accountId ?? projectAccountId ?? refs.accountId ?? null

  if (accountId && !deliverableScope && !projectAccountId && ctx.role !== 'OWNER') {
    const account = await prisma.account.findFirst({
      where: {
        id: accountId,
        deletedAt: null,
        ...accountOptionsWhereClause(ctx.userId, ctx.role),
      },
      select: { id: true },
    })
    if (!account) throw new TaskScopeError('ACCOUNT_FORBIDDEN')
  }

  return {
    projectId: deliverableScope?.projectId ?? refs.projectId ?? null,
    accountId,
    deliverableId: refs.deliverableId ?? null,
  }
}
