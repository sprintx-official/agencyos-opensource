import { Prisma } from '@prisma/client'
import { DeleteObjectCommand } from '@aws-sdk/client-s3'
import { prisma } from '../../shared/lib/prisma'
import { uploadFile, s3, R2_BUCKET } from '../../shared/lib/storage'
import { logger } from '../../shared/lib/logger'
import { HttpError, forbidden, notFound } from '../../shared/lib/http-error'
import { projectRoleWhereClause } from '../projects/projects.service'
import { bdWhereClause } from '../accounts/accounts.service'
import { canAccessDoc } from '../docs/docs.access.service'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { enqueueAttachmentExtraction } from '../file-intelligence/worker'

export interface UploadTarget {
  projectId?: string
  accountId?: string
  deliverableId?: string
  docId?: string
}

interface UploadActor {
  userId: string
  role: string
  clientProjectIds?: readonly string[]
}

function detectFileType(
  mimeType: string,
): 'IMAGE' | 'DOCUMENT' | 'VIDEO' | 'SPREADSHEET' | 'OTHER' {
  if (mimeType.startsWith('image/')) return 'IMAGE'
  if (mimeType.startsWith('video/')) return 'VIDEO'
  if (mimeType.includes('spreadsheet')) return 'SPREADSHEET'
  if (
    mimeType.includes('pdf') ||
    mimeType.includes('document') ||
    mimeType.includes('presentation') ||
    mimeType.includes('msword') ||
    mimeType.includes('text/') ||
    mimeType.startsWith('audio/')
  )
    return 'DOCUMENT'
  return 'OTHER'
}

async function rollbackUploadedBatch(
  uploaded: Array<{ storageKey: string; attachmentId: string }>,
): Promise<void> {
  for (const item of uploaded) {
    try {
      await s3.send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: item.storageKey }))
    } catch (err) {
      logger.warn({ err, storageKey: item.storageKey }, 'Failed to rollback R2 object')
    }
    if (item.attachmentId) {
      try {
        await prisma.attachment.delete({ where: { id: item.attachmentId } })
      } catch (err) {
        logger.warn({ err, attachmentId: item.attachmentId }, 'Failed to rollback attachment row')
      }
    }
  }
}

export async function assertUploadTargetAccess(
  actor: UploadActor,
  target: UploadTarget,
): Promise<UploadTarget> {
  const { userId, role } = actor
  const { projectId, accountId, deliverableId, docId } = target

  if (role === 'CLIENT') {
    if (!projectId) throw forbidden('Project is required')
    if (!actor.clientProjectIds?.includes(projectId)) throw notFound('Project not found')
    return { projectId }
  }

  if (projectId) {
    const project = await prisma.project.findFirst({
      where: { id: projectId, ...projectRoleWhereClause(userId, role) },
    })
    if (!project) throw forbidden('No access to this project')
  }

  if (accountId) {
    if (role === 'BUILDER') throw forbidden('Builders cannot upload to accounts directly')
    const account = await prisma.account.findFirst({
      where: { id: accountId, ...bdWhereClause(userId, role) },
    })
    if (!account) throw forbidden('No access to this account')
  }

  if (deliverableId) {
    const deliverable = await prisma.deliverable.findFirst({
      where: { id: deliverableId, project: { ...projectRoleWhereClause(userId, role) } },
    })
    if (!deliverable) throw forbidden('No access to this deliverable')
  }

  if (docId) {
    const access = await canAccessDoc(userId, docId, role)
    if (!access.allowed || access.permission === 'VIEW')
      throw forbidden('No edit access to this doc')
  }

  return target
}

export async function assertMessageTargetsAccess(
  actor: UploadActor,
  messageIds: Array<string | null>,
): Promise<void> {
  const uniqueMessageIds = [...new Set(messageIds.filter((id): id is string => Boolean(id)))]
  if (uniqueMessageIds.length === 0) return

  const messageSelect = { id: true, conversationId: true } satisfies Prisma.MessageSelect
  const targetMessages: Array<Prisma.MessageGetPayload<{ select: typeof messageSelect }>> =
    await prisma.message.findMany({
      where: { id: { in: uniqueMessageIds } },
      select: messageSelect,
    })
  if (targetMessages.length !== uniqueMessageIds.length) throw notFound('Message not found')

  const conversationIds = [
    ...new Set(targetMessages.map((m: (typeof targetMessages)[number]) => m.conversationId)),
  ]
  for (const conversationId of conversationIds) {
    const access = await checkConversationAccess(actor.userId, actor.role, conversationId, 'read')
    if (!access.ok) {
      throw new HttpError(
        access.reason === 'not-found' ? 404 : 403,
        'FORBIDDEN',
        'No access to this conversation',
      )
    }
  }
}

export async function storeAttachments(
  files: Express.Multer.File[],
  uploadedById: string,
  target: UploadTarget,
  messageIds: Array<string | null> = [],
) {
  const results = []
  const uploaded: Array<{ storageKey: string; attachmentId: string }> = []

  try {
    for (const [index, file] of files.entries()) {
      const { storageKey, storageUrl } = await uploadFile(
        file.buffer,
        file.originalname,
        file.mimetype,
      )

      // Track the R2 object before the DB insert so a create failure still cleans up.
      const entry = { storageKey, attachmentId: '' }
      uploaded.push(entry)

      const attachment = await prisma.attachment.create({
        data: {
          fileName: file.originalname,
          fileSize: file.size,
          mimeType: file.mimetype,
          storageKey,
          storageUrl,
          fileType: detectFileType(file.mimetype),
          uploadedById,
          messageId: messageIds[index] || undefined,
          accountId: target.accountId,
          projectId: target.projectId,
          deliverableId: target.deliverableId,
          docId: target.docId,
        },
      })
      entry.attachmentId = attachment.id

      await enqueueAttachmentExtraction({
        attachmentId: attachment.id,
        storageKey,
        mimeType: file.mimetype,
        fileName: file.originalname,
        fileSize: file.size,
      })

      results.push(attachment)
    }
  } catch (err) {
    await rollbackUploadedBatch(uploaded)
    throw err
  }
  return results
}
