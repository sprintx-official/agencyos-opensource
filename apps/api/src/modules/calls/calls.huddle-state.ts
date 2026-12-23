import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { getIO } from '../../shared/socket/index'
import { MESSAGE_INCLUDE } from '../../shared/socket/conversation-message-shared'
import {
  createMessageInTx,
  signMessageWithSeq,
  type CreatedMessage,
} from '../../shared/socket/conversation-message-create'
import { nextSeq } from '../chat-sync/seq'

export interface LiveHuddleInfo {
  huddleId: string
  count: number
  participantIds: string[]
}

export async function getLiveHuddleForConversation(
  conversationId: string,
): Promise<LiveHuddleInfo | null> {
  const huddle = await prisma.huddle.findFirst({
    where: { conversationId, status: 'ACTIVE' },
    select: { id: true },
  })
  if (!huddle) return null

  const openSessions = await prisma.huddleSession.findMany({
    where: { huddleId: huddle.id, leftAt: null },
    select: { userId: true },
    distinct: ['userId'],
  })

  const participantIds = openSessions.map((s: { userId: string }) => s.userId)
  return { huddleId: huddle.id, count: participantIds.length, participantIds }
}

interface HuddleParticipantMeta {
  id: string
  name: string
  avatarUrl: string | null
}

interface EnsureHuddleStartedMessageInput {
  huddleId: string
  conversationId: string
  startedById: string
  platform: Prisma.MessageUncheckedCreateInput['platform']
  projectId: string | null
  accountId: string | null
  sentAt: Date
  metadata?: Record<string, unknown>
}

export async function ensureHuddleStartedMessage(
  input: EnsureHuddleStartedMessageInput,
): Promise<{ created: boolean; message: CreatedMessage }> {
  const existing = await prisma.message.findFirst({
    where: {
      conversationId: input.conversationId,
      messageType: 'HUDDLE_STARTED',
      metadata: { path: ['huddleId'], equals: input.huddleId },
    },
    include: MESSAGE_INCLUDE,
    orderBy: { sentAt: 'desc' },
  })
  if (existing) return { created: false, message: existing as CreatedMessage }

  const result = await createMessageInTx(prisma, {
    conversationId: input.conversationId,
    senderType: 'TEAM_MEMBER',
    senderId: input.startedById,
    content: '',
    platform: input.platform,
    messageType: 'HUDDLE_STARTED',
    sentAt: input.sentAt,
    metadata: {
      huddleId: input.huddleId,
      conversationId: input.conversationId,
      recording: null,
      ...(input.metadata ?? {}),
    } as Prisma.InputJsonValue,
    projectId: input.projectId,
    accountId: input.accountId,
    clientMessageId: `huddle-started:${input.huddleId}`,
  })

  return { created: !result.deduped, message: result.message }
}

export async function markHuddleStartedMessageEnded(
  conversationId: string,
  huddleId: string,
  metaPatch: {
    endedAt: string
    durationSeconds: number
    participantCount: number
    startedAt: string
    participants: HuddleParticipantMeta[]
  },
): Promise<void> {
  const msg = await prisma.message.findFirst({
    where: {
      conversationId,
      messageType: 'HUDDLE_STARTED',
      metadata: { path: ['huddleId'], equals: huddleId },
    },
    orderBy: { sentAt: 'desc' },
  })
  if (!msg) return
  const updated = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const seq = await nextSeq(tx, conversationId)
    await tx.$queryRaw`SELECT id FROM messages WHERE id = ${msg.id} FOR UPDATE`
    const current = await tx.message.findUnique({ where: { id: msg.id }, include: MESSAGE_INCLUDE })
    if (!current) return null
    const existing = (current.metadata ?? {}) as Record<string, unknown>
    return tx.message.update({
      where: { id: msg.id },
      data: {
        metadata: { ...existing, ...metaPatch } as unknown as Prisma.InputJsonValue,
        updatedSeq: seq,
      },
      include: MESSAGE_INCLUDE,
    })
  })
  if (!updated) return
  try {
    const signed = await signMessageWithSeq(updated)
    getIO().to(`conversation:${conversationId}`).emit('chat:message:updated', signed)
  } catch (err) {
    logger.warn({ err, huddleId }, 'chat:message:updated emit failed after huddle ended')
  }
}
