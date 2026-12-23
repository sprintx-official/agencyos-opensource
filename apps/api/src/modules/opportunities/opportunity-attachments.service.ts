import { prisma } from '../../shared/lib/prisma'
import { logActivity } from '../../shared/lib/activity'
import { HttpError, forbidden, notFound } from '../../shared/lib/http-error'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import { canAccessFile } from '../files/files.access.service'

const uploaderSelect = { select: { id: true, firstName: true, lastName: true, avatarUrl: true } }

export async function listOpportunityAttachments(opportunityId: string) {
  const attachments = await prisma.attachment.findMany({
    where: { opportunityId, deletedAt: null },
    include: { uploadedBy: uploaderSelect },
    orderBy: { createdAt: 'desc' },
  })
  return withSignedAvatars(attachments)
}

export async function attachFileToOpportunity(
  user: { userId: string; role: string },
  opportunityId: string,
  attachmentId: string,
) {
  const access = await canAccessFile(user.userId, attachmentId, user.role)
  if (!access.allowed) throw forbidden('You do not have access to this file')

  const existing = await prisma.attachment.findUnique({
    where: { id: attachmentId },
    include: { opportunity: { select: { deletedAt: true } } },
  })
  if (!existing) throw notFound('Attachment not found')
  if (
    existing.opportunityId &&
    existing.opportunityId !== opportunityId &&
    existing.opportunity?.deletedAt === null
  ) {
    throw new HttpError(
      409,
      'CONFLICT',
      'File is already attached to another opportunity. Detach it first.',
    )
  }

  const attachment = await prisma.attachment.update({
    where: { id: attachmentId },
    data: { opportunityId },
    include: { uploadedBy: uploaderSelect },
  })
  logActivity({
    userId: user.userId,
    action: 'UPLOADED',
    entityType: 'OPPORTUNITY',
    entityId: opportunityId,
    description: `Attached file "${attachment.fileName}"`,
  })
  return withSignedAvatars(attachment)
}

export async function detachFileFromOpportunity(
  userId: string,
  opportunityId: string,
  attachmentId: string,
) {
  const attachment = await prisma.attachment.findUnique({ where: { id: attachmentId } })
  if (!attachment || attachment.opportunityId !== opportunityId) {
    throw notFound('Attachment not found on this opportunity')
  }
  await prisma.attachment.update({ where: { id: attachmentId }, data: { opportunityId: null } })
  logActivity({
    userId,
    action: 'DELETED',
    entityType: 'OPPORTUNITY',
    entityId: opportunityId,
    description: `Detached file "${attachment.fileName}"`,
  })
}
