import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import {
  hydrateReferences,
  validateSenderCanReference,
  type MessageReferenceInput,
} from '../project-chat/project-chat.references'
import { accessibleTaskWhere } from './tasks.helpers'

export interface TaskCommentMetadata {
  mentions: { userIds: string[]; everyone: false; here: false }
  references: MessageReferenceInput[]
  attachmentIds: string[]
}

type MentionableUser = {
  id: string
  firstName: string
  lastName: string
  avatarUrl: string | null
  role: string
}

type MentionedUser = Omit<MentionableUser, 'role'>

type CommentAttachment = {
  id: string
  fileName: string
  fileSize: number
  mimeType: string
}

export function normalizeTaskCommentMetadata(value: unknown): TaskCommentMetadata {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const mentionsRaw =
    raw.mentions && typeof raw.mentions === 'object'
      ? (raw.mentions as Record<string, unknown>)
      : {}
  const userIds = Array.isArray(mentionsRaw.userIds)
    ? [...new Set(mentionsRaw.userIds.filter((id): id is string => typeof id === 'string'))]
    : []
  const references = Array.isArray(raw.references)
    ? raw.references.filter(
        (ref): ref is MessageReferenceInput =>
          !!ref &&
          typeof ref === 'object' &&
          ((ref as MessageReferenceInput).type === 'doc' ||
            (ref as MessageReferenceInput).type === 'task') &&
          typeof (ref as MessageReferenceInput).id === 'string',
      )
    : []
  const attachmentIds = Array.isArray(raw.attachmentIds)
    ? [...new Set(raw.attachmentIds.filter((id): id is string => typeof id === 'string'))]
    : []
  return {
    mentions: { userIds, everyone: false, here: false },
    references,
    attachmentIds,
  }
}

export async function validateTaskCommentContent(
  taskId: string,
  userId: string,
  userRole: string,
  metadata: TaskCommentMetadata,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const references = await validateSenderCanReference(userId, userRole, metadata.references)
  if (!references.ok) return { ok: false, message: references.reason }

  if (metadata.attachmentIds.length) {
    const count = await prisma.attachment.count({
      where: { id: { in: metadata.attachmentIds }, taskId, deletedAt: null },
    })
    if (count !== metadata.attachmentIds.length) {
      return { ok: false, message: 'One or more attachments are not attached to this task' }
    }
  }

  if (metadata.mentions.userIds.length) {
    const access = await Promise.all(
      metadata.mentions.userIds.map((mentionedUserId) =>
        userCanAccessTask(mentionedUserId, taskId),
      ),
    )
    if (access.some((allowed) => !allowed)) {
      return { ok: false, message: 'One or more mentioned people cannot access this task' }
    }
  }
  return { ok: true }
}

export async function listTaskCommentMentionables(taskId: string) {
  const users = (await prisma.user.findMany({
    where: { status: 'ACTIVE', deletedAt: null },
    select: { ...USER_PUBLIC_SELECT, role: true },
    orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
  })) as MentionableUser[]
  const access = await Promise.all(
    users.map((user) => userCanAccessTask(user.id, taskId, user.role)),
  )
  return users.filter((_, index) => access[index]).map(({ role: _role, ...user }) => user)
}

async function userCanAccessTask(userId: string, taskId: string, knownRole?: string) {
  const role =
    knownRole ??
    (
      await prisma.user.findFirst({
        where: { id: userId, status: 'ACTIVE', deletedAt: null },
        select: { role: true },
      })
    )?.role
  if (!role) return false
  const task = await prisma.task.findFirst({
    where: { id: taskId, deletedAt: null, ...accessibleTaskWhere({ userId, role }) },
    select: { id: true },
  })
  return Boolean(task)
}

export async function hydrateTaskComments<
  T extends { id: string; metadata?: Prisma.JsonValue | null },
>(viewerId: string, viewerRole: string, comments: T[]) {
  const normalized = comments.map((comment) => normalizeTaskCommentMetadata(comment.metadata))
  const allReferences = normalized.flatMap((metadata) => metadata.references)
  const allMentionIds = [...new Set(normalized.flatMap((metadata) => metadata.mentions.userIds))]
  const allAttachmentIds = [...new Set(normalized.flatMap((metadata) => metadata.attachmentIds))]
  const [references, mentionedUsers, attachments] = await Promise.all([
    hydrateReferences(viewerId, viewerRole, allReferences),
    allMentionIds.length
      ? (prisma.user.findMany({
          where: { id: { in: allMentionIds }, deletedAt: null },
          select: USER_PUBLIC_SELECT,
        }) as Promise<MentionedUser[]>)
      : Promise.resolve([] as MentionedUser[]),
    allAttachmentIds.length
      ? (prisma.attachment.findMany({
          where: { id: { in: allAttachmentIds }, deletedAt: null },
          select: { id: true, fileName: true, fileSize: true, mimeType: true },
        }) as Promise<CommentAttachment[]>)
      : Promise.resolve([] as CommentAttachment[]),
  ])
  const userById = new Map(mentionedUsers.map((user) => [user.id, user]))
  const attachmentById = new Map(attachments.map((attachment) => [attachment.id, attachment]))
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
        const attachment = attachmentById.get(id)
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
