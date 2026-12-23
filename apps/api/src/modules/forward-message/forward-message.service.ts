import type { Prisma } from '@prisma/client'
import { FORWARDABLE_CONVERSATION_TYPES, isForwardableConversationType } from '@agencyos/types'
import type { ForwardableConversationType } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { nextSeq } from '../chat-sync/seq'

const MESSAGE_INCLUDE = {
  sender: { select: USER_PUBLIC_SELECT },
  reactions: { include: { user: { select: USER_PUBLIC_SELECT } } },
} satisfies Prisma.MessageInclude

type CreatedForwardedMessage = Prisma.MessageGetPayload<{ include: typeof MESSAGE_INCLUDE }>

interface CreateForwardsResult {
  conversationId: string
  conversationType: ForwardableConversationType
  projectId: string | null
  accountId: string | null
  message: CreatedForwardedMessage
}

interface CreateForwardsInput {
  userId: string
  role: string
  sourceMessageId: string
  targetConversationIds: string[]
}

export async function createForwards(
  input: CreateForwardsInput,
): Promise<{ ok: true; results: CreateForwardsResult[] } | { ok: false; error: string }> {
  const { userId, role, sourceMessageId, targetConversationIds } = input

  const source = await prisma.message.findUnique({
    where: { id: sourceMessageId },
    include: {
      conversation: {
        select: { id: true, type: true, title: true, projectId: true, deletedAt: true },
      },
      sender: { select: USER_PUBLIC_SELECT },
      accountContact: { select: { id: true, name: true } },
    },
  })

  if (!source || source.deletedAt) return { ok: false, error: 'Source message not found' }
  if (source.messageType === 'SYSTEM') {
    return { ok: false, error: 'System messages cannot be forwarded' }
  }
  if (!source.conversation || source.conversation.deletedAt) {
    return { ok: false, error: 'Source conversation unavailable' }
  }
  if (!isForwardableConversationType(source.conversation.type)) {
    return { ok: false, error: 'Only live chat messages can be forwarded' }
  }

  const sourceAccess = await checkConversationAccess(userId, role, source.conversationId, 'read')
  if (!sourceAccess.ok) return { ok: false, error: 'Access denied to source message' }

  const sourceProject = source.conversation.projectId
    ? await prisma.project.findUnique({
        where: { id: source.conversation.projectId },
        select: { name: true },
      })
    : null

  const senderName = resolveSenderName(source)
  const sourceLabel = resolveSourceLabel(source.conversation, sourceProject?.name)

  const sourceMeta =
    source.metadata && typeof source.metadata === 'object' && !Array.isArray(source.metadata)
      ? (source.metadata as Record<string, unknown>)
      : {}
  const sourceMentions = sourceMeta.mentions as
    | { userIds?: string[]; everyone?: boolean; here?: boolean }
    | undefined
  const sourceLinkPreview = sourceMeta.linkPreview as Record<string, unknown> | undefined
  const sourceFiles = Array.isArray(sourceMeta.files) ? (sourceMeta.files as unknown[]) : []

  const mentionedUserIds = sourceMentions?.userIds ?? []
  const mentionedUsers =
    mentionedUserIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: mentionedUserIds } },
          select: USER_PUBLIC_SELECT,
        })
      : []

  const forwardedFrom: Record<string, unknown> = {
    messageId: source.id,
    conversationId: source.conversationId,
    sentAt: source.sentAt.toISOString(),
    senderName,
    senderType: source.senderType,
    ...(source.senderId ? { senderId: source.senderId } : {}),
    ...(source.accountContactId ? { accountContactId: source.accountContactId } : {}),
    ...(sourceLabel ? { sourceLabel } : {}),
    ...(source.sender ? { sender: source.sender } : {}),
    ...(mentionedUsers.length > 0 ? { mentionedUsers } : {}),
  }

  const targets = await prisma.conversation.findMany({
    where: {
      id: { in: targetConversationIds },
      deletedAt: null,
      type: { in: FORWARDABLE_CONVERSATION_TYPES as unknown as ForwardableConversationType[] },
    },
    select: { id: true, type: true, projectId: true, accountId: true },
  })

  type Target = (typeof targets)[number]
  const writableTargets = (
    await Promise.all(
      targets.map(async (target: Target): Promise<Target | null> => {
        if (!isForwardableConversationType(target.type)) return null
        const access = await checkConversationAccess(userId, role, target.id, 'write')
        return access.ok ? target : null
      }),
    )
  ).filter((t): t is Target => t !== null)

  if (writableTargets.length === 0) return { ok: true, results: [] }

  const results: CreateForwardsResult[] = []

  await prisma.$transaction(
    async (tx: Prisma.TransactionClient) => {
      const now = new Date()
      for (const target of writableTargets) {
        const metadata: Prisma.InputJsonValue = {
          forwardedFrom: forwardedFrom as Prisma.InputJsonObject,
          ...(sourceFiles.length > 0 ? { files: sourceFiles as Prisma.InputJsonValue[] } : {}),
          ...(sourceMentions ? { mentions: sourceMentions as Prisma.InputJsonObject } : {}),
          ...(sourceLinkPreview
            ? { linkPreview: sourceLinkPreview as Prisma.InputJsonObject }
            : {}),
        }

        const seq = await nextSeq(tx, target.id)
        const created = await tx.message.create({
          data: {
            conversationId: target.id,
            senderType: 'TEAM_MEMBER',
            senderId: userId,
            content: source.content,
            platform: target.type === 'DIRECT' ? 'DIRECT' : 'INTERNAL',
            messageType: sourceFiles.length > 0 ? 'FILE' : 'TEXT',
            sentAt: now,
            metadata,
            serverSeq: seq,
            updatedSeq: seq,
            ...(target.projectId ? { projectId: target.projectId } : {}),
            ...(target.accountId ? { accountId: target.accountId } : {}),
          },
          include: MESSAGE_INCLUDE,
        })

        await tx.conversation.update({
          where: { id: target.id },
          data: { updatedAt: now },
        })

        results.push({
          conversationId: target.id,
          conversationType: target.type,
          projectId: target.projectId,
          accountId: target.accountId,
          message: created,
        })
      }
    },
    { timeout: 15000, maxWait: 5000 },
  )

  return { ok: true, results }
}

function resolveSenderName(source: {
  senderType: string
  externalSenderName: string | null
  sender: { firstName: string; lastName: string } | null
  accountContact: { name: string } | null
}): string {
  if (source.senderType === 'TEAM_MEMBER' && source.sender) {
    return `${source.sender.firstName} ${source.sender.lastName}`.trim()
  }
  if (source.senderType === 'CLIENT_CONTACT' && source.accountContact) {
    return source.accountContact.name
  }
  return source.externalSenderName ?? 'Unknown'
}

function resolveSourceLabel(
  conversation: { type: string; title: string | null },
  projectName: string | null | undefined,
): string | undefined {
  if (conversation.type === 'PROJECT_CHAT') return projectName ?? conversation.title ?? undefined
  if (conversation.type === 'CHANNEL') return conversation.title ?? undefined
  return undefined
}
