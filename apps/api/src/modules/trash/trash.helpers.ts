import type { Prisma } from '@prisma/client'
import { HttpError, notFound } from '../../shared/lib/http-error'

class TrashServiceError extends HttpError {
  constructor(message: string) {
    super(409, 'CONFLICT', message)
    this.name = 'TrashServiceError'
  }
}

export async function orEntityNotFound<T>(operation: Promise<T>): Promise<T> {
  try {
    return await operation
  } catch (err) {
    if ((err as { code?: string }).code === 'P2025') throw notFound('Entity not found')
    throw err
  }
}

export async function guardActiveMeetingSchedule(
  client: Prisma.TransactionClient,
  conversationId: string | string[],
) {
  const conversationIds = Array.isArray(conversationId) ? conversationId : [conversationId]
  if (!conversationIds.length) return
  const activeSchedule = await client.meetingSchedule.findFirst({
    where: { conversationId: { in: conversationIds }, deletedAt: null },
    select: { id: true, title: true },
  })
  if (activeSchedule) {
    throw new TrashServiceError(
      `Cannot permanently delete this conversation: it has an active meeting schedule ("${activeSchedule.title}"). Deactivate or delete the schedule in Meetings first.`,
    )
  }
}

export async function cascadeDeleteVaultEnvironments(
  tx: Prisma.TransactionClient,
  where: Prisma.VaultEnvironmentWhereInput,
) {
  await tx.vaultEnvironmentShare.deleteMany({ where: { environment: where } })
  await tx.vaultEnvironment.deleteMany({ where })
}

export async function cascadeDeleteDocChildren(
  tx: Prisma.TransactionClient,
  where: Prisma.DocWhereInput,
) {
  await tx.docView.deleteMany({ where: { doc: where } })
  await tx.docShare.deleteMany({ where: { doc: where } })
  await tx.docTagAssignment.deleteMany({ where: { doc: where } })
}

export async function cascadeDeleteMessageArtifacts(
  tx: Prisma.TransactionClient,
  messageIds: string[],
) {
  if (!messageIds.length) return
  await tx.messageRead.deleteMany({ where: { messageId: { in: messageIds } } })
  await tx.messageReaction.deleteMany({ where: { messageId: { in: messageIds } } })
  await tx.attachment.deleteMany({ where: { messageId: { in: messageIds } } })
}

export async function detachOrphanedMessageReferences(
  tx: Prisma.TransactionClient,
  messageIds: string[],
) {
  if (!messageIds.length) return
  await tx.notification.deleteMany({ where: { messageId: { in: messageIds } } })
  await tx.docAccessRequest.updateMany({
    where: { messageId: { in: messageIds } },
    data: { messageId: null },
  })
  await tx.projectCredential.updateMany({
    where: { extractedFromMessageId: { in: messageIds } },
    data: { extractedFromMessageId: null },
  })
  await tx.opportunity.updateMany({
    where: { sourceMessageId: { in: messageIds } },
    data: { sourceMessageId: null },
  })
  await tx.message.updateMany({
    where: { id: { in: messageIds }, parentMessageId: { not: null } },
    data: { parentMessageId: null },
  })
}
