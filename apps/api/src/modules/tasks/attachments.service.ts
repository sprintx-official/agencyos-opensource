import { prisma } from '../../shared/lib/prisma'
import { HttpError, forbidden, notFound } from '../../shared/lib/http-error'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import { canAccessFile } from '../files/files.access.service'
import { logTaskActivity } from './tasks.service'

const uploaderSelect = { select: { id: true, firstName: true, lastName: true, avatarUrl: true } }

export async function listTaskAttachments(taskId: string) {
  const attachments = await prisma.attachment.findMany({
    where: { taskId, deletedAt: null },
    include: { uploadedBy: uploaderSelect },
    orderBy: { createdAt: 'desc' },
  })
  return withSignedAvatars(attachments)
}

export async function attachFileToTask(
  user: { userId: string; role: string },
  taskId: string,
  attachmentId: string,
) {
  const access = await canAccessFile(user.userId, attachmentId, user.role)
  if (!access.allowed) throw forbidden('You do not have access to this file')

  const existing = await prisma.attachment.findUnique({
    where: { id: attachmentId },
    include: { task: { select: { deletedAt: true } } },
  })
  if (!existing) throw notFound('Attachment not found')
  if (existing.taskId && existing.taskId !== taskId && existing.task?.deletedAt === null) {
    throw new HttpError(
      409,
      'CONFLICT',
      'File is already attached to another task. Detach it first.',
    )
  }

  const attachment = await prisma.attachment.update({
    where: { id: attachmentId },
    data: { taskId },
    include: { uploadedBy: uploaderSelect },
  })
  await logTaskActivity(user.userId, taskId, 'UPLOADED', `Attached file "${attachment.fileName}"`)
  return withSignedAvatars(attachment)
}

export async function detachFileFromTask(userId: string, taskId: string, attachmentId: string) {
  const attachment = await prisma.attachment.findUnique({ where: { id: attachmentId } })
  if (!attachment || attachment.taskId !== taskId) {
    throw notFound('Attachment not found on this task')
  }
  await prisma.attachment.update({ where: { id: attachmentId }, data: { taskId: null } })
  await logTaskActivity(userId, taskId, 'DELETED', `Detached file "${attachment.fileName}"`)
}
