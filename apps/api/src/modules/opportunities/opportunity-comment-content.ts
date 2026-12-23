import { prisma } from '../../shared/lib/prisma'
import { BD_ROLES, isBdEquivalent } from '@agencyos/types'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import {
  hydrateReferences,
  validateSenderCanReference,
} from '../project-chat/project-chat.references'
import {
  normalizeTaskCommentMetadata,
  type TaskCommentMetadata,
} from '../tasks/task-comment-content'

export type OpportunityCommentMetadata = TaskCommentMetadata

export const normalizeOpportunityCommentMetadata = normalizeTaskCommentMetadata

export async function userCanAccessOpportunity(
  userId: string,
  opportunityId: string,
  knownRole?: string,
) {
  const role =
    knownRole ??
    (
      await prisma.user.findFirst({
        where: { id: userId, status: 'ACTIVE', deletedAt: null },
        select: { role: true },
      })
    )?.role
  if (!role) return false
  if (role !== 'OWNER' && !isBdEquivalent(role) && role !== 'BUILDER') return false

  const opportunity = await prisma.opportunity.findFirst({
    where:
      role === 'BUILDER'
        ? { id: opportunityId, assignedToId: userId, deletedAt: null }
        : { id: opportunityId, deletedAt: null },
    select: { id: true },
  })
  return Boolean(opportunity)
}

export async function validateOpportunityCommentContent(
  opportunityId: string,
  userId: string,
  userRole: string,
  metadata: OpportunityCommentMetadata,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const references = await validateSenderCanReference(userId, userRole, metadata.references)
  if (!references.ok) return { ok: false, message: references.reason }

  if (metadata.attachmentIds.length) {
    const count = await prisma.attachment.count({
      where: { id: { in: metadata.attachmentIds }, opportunityId, deletedAt: null },
    })
    if (count !== metadata.attachmentIds.length) {
      return { ok: false, message: 'One or more attachments are not attached to this opportunity' }
    }
  }

  if (metadata.mentions.userIds.length) {
    const access = await Promise.all(
      metadata.mentions.userIds.map((mentionedUserId) =>
        userCanAccessOpportunity(mentionedUserId, opportunityId),
      ),
    )
    if (access.some((allowed) => !allowed)) {
      return { ok: false, message: 'One or more mentioned people cannot access this opportunity' }
    }
  }
  return { ok: true }
}

export async function listOpportunityCommentMentionables(opportunityId: string) {
  const users = await prisma.user.findMany({
    where: { status: 'ACTIVE', deletedAt: null, role: { in: ['OWNER', ...BD_ROLES, 'BUILDER'] } },
    select: { ...USER_PUBLIC_SELECT, role: true },
    orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
  })
  const access = await Promise.all(
    users.map((user: { id: string; role: string }) =>
      userCanAccessOpportunity(user.id, opportunityId, user.role),
    ),
  )
  return users
    .filter((_: unknown, index: number) => access[index])
    .map(({ role: _role, ...user }: { role: string; [key: string]: unknown }) => user)
}

export async function hydrateOpportunityComments<
  T extends { id: string; metadata?: unknown | null },
>(viewerId: string, viewerRole: string, comments: T[]) {
  const normalized = comments.map((comment) =>
    normalizeOpportunityCommentMetadata(comment.metadata),
  )
  const allReferences = normalized.flatMap((metadata) => metadata.references)
  const allMentionIds = [...new Set(normalized.flatMap((metadata) => metadata.mentions.userIds))]
  const allAttachmentIds = [...new Set(normalized.flatMap((metadata) => metadata.attachmentIds))]
  const [references, mentionedUsers, attachments] = await Promise.all([
    hydrateReferences(viewerId, viewerRole, allReferences),
    allMentionIds.length
      ? prisma.user.findMany({
          where: { id: { in: allMentionIds }, deletedAt: null },
          select: USER_PUBLIC_SELECT,
        })
      : Promise.resolve([]),
    allAttachmentIds.length
      ? prisma.attachment.findMany({
          where: { id: { in: allAttachmentIds }, deletedAt: null },
          select: { id: true, fileName: true, fileSize: true, mimeType: true },
        })
      : Promise.resolve([]),
  ])
  const userById = new Map(mentionedUsers.map((user: { id: string }) => [user.id, user]))
  const attachmentById = new Map(
    attachments.map((attachment: { id: string }) => [attachment.id, attachment]),
  )
  let referenceIndex = 0
  return comments.map((comment, index) => {
    const metadata = normalized[index]
    const commentReferences = references.slice(
      referenceIndex,
      referenceIndex + metadata.references.length,
    )
    referenceIndex += metadata.references.length
    return {
      ...comment,
      mentions: metadata.mentions,
      mentionedUsers: metadata.mentions.userIds.flatMap((id) => {
        const user = userById.get(id)
        return user ? [user] : []
      }),
      references: commentReferences,
      attachments: metadata.attachmentIds.flatMap((id) => {
        const attachment = attachmentById.get(id) as
          | { id: string; fileName: string; fileSize: number; mimeType: string }
          | undefined
        return attachment
          ? [
              {
                fileId: attachment.id,
                fileName: attachment.fileName,
                fileSize: attachment.fileSize,
                mimeType: attachment.mimeType,
              },
            ]
          : []
      }),
    }
  })
}
