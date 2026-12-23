import type { Prisma } from '@prisma/client'
import { bdWhereClause } from '../../accounts/accounts.service'
import { importedAttachmentFilter } from './imported-attachment-policy'

export function attachmentAccessWhere(
  ctx: { userId: string; role: string; scopes?: readonly string[] },
  attachmentId: string,
): Prisma.AttachmentWhereInput {
  if (ctx.role === 'OWNER')
    return { id: attachmentId, deletedAt: null, ...importedAttachmentFilter(ctx) }

  const where = bdWhereClause(ctx.userId, ctx.role)
  const liveAccount = { ...where, deletedAt: null }
  const liveProject = { deletedAt: null, account: liveAccount }
  const liveDeliverable = { deletedAt: null, project: liveProject }

  return {
    id: attachmentId,
    deletedAt: null,
    ...importedAttachmentFilter(ctx),
    OR: [
      { account: liveAccount },
      { project: liveProject },
      { deliverable: liveDeliverable },
      { message: { deletedAt: null, conversation: { deletedAt: null, account: liveAccount } } },
      {
        task: {
          deletedAt: null,
          OR: [
            { account: liveAccount },
            { project: liveProject },
            { deliverable: liveDeliverable },
          ],
        },
      },
      {
        doc: {
          deletedAt: null,
          OR: [
            { account: liveAccount },
            { project: liveProject },
            { deliverable: liveDeliverable },
          ],
        },
      },
      { assistantThread: { userId: ctx.userId } },
    ],
  }
}
