import type { Server } from 'socket.io'
import { prisma } from '../../shared/lib/prisma'
import type { ConversationLite } from '../../shared/lib/conversation-access'
import { getConversationTeamMemberIds } from '../../shared/socket/conversation-broadcast'
import { room } from '../../shared/socket/conversation-message-shared'
import { mergeCursor } from './cursor-merge'

export interface Cursor {
  userId: string
  deliveredSeq: number
  readSeq: number
}

interface AdvanceArgs {
  userId: string
  conversationId: string
  deliveredSeq?: number
  readSeq?: number
}

export async function advanceCursor(args: AdvanceArgs): Promise<Cursor | null> {
  const { userId, conversationId } = args
  return prisma.$transaction(async (tx: typeof prisma) => {
    const conversation = await tx.conversation.findUnique({
      where: { id: conversationId },
      select: { msgSeq: true },
    })
    if (!conversation) return null
    await tx.conversationRead.upsert({
      where: { userId_conversationId: { userId, conversationId } },
      create: { userId, conversationId },
      update: {},
    })
    const [row] = await tx.$queryRaw<Array<{ lastDeliveredSeq: bigint; lastReadSeq: bigint }>>`
      SELECT "lastDeliveredSeq", "lastReadSeq" FROM "conversation_reads"
      WHERE "userId" = ${userId} AND "conversationId" = ${conversationId} FOR UPDATE`
    const current = {
      deliveredSeq: Number(row?.lastDeliveredSeq ?? 0n),
      readSeq: Number(row?.lastReadSeq ?? 0n),
    }
    const next = mergeCursor(current, args, Number(conversation.msgSeq))
    if (!next) return null
    const readMoved = next.readSeq > current.readSeq
    await tx.conversationRead.update({
      where: { userId_conversationId: { userId, conversationId } },
      data: {
        lastDeliveredSeq: BigInt(next.deliveredSeq),
        lastReadSeq: BigInt(next.readSeq),
        ...(readMoved ? { lastReadAt: new Date() } : {}),
      },
    })
    if (readMoved) {
      await tx.notification.updateMany({
        where: { userId, conversationId, isRead: false },
        data: { isRead: true },
      })
    }
    return { userId, ...next }
  })
}

async function listCursors(
  conversation: ConversationLite,
): Promise<{ members: string[]; cursors: Cursor[] }> {
  const members = await getConversationTeamMemberIds(conversation)
  const rows = await prisma.conversationRead.findMany({
    where: { conversationId: conversation.id, userId: { in: members } },
    select: { userId: true, lastDeliveredSeq: true, lastReadSeq: true },
  })
  return {
    members,
    cursors: rows.map((r: { userId: string; lastDeliveredSeq: bigint; lastReadSeq: bigint }) => ({
      userId: r.userId,
      deliveredSeq: Number(r.lastDeliveredSeq),
      readSeq: Number(r.lastReadSeq),
    })),
  }
}

export function emitCursor(io: Server, conversationId: string, cursor: Cursor): void {
  io.to(room(conversationId)).emit('chat:cursor', { conversationId, ...cursor })
}

export async function listCursorsFor(
  conversationId: string,
): Promise<{ members: string[]; cursors: Cursor[] }> {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: { id: true, type: true, projectId: true, accountId: true, deletedAt: true },
  })
  if (!conversation) return { members: [], cursors: [] }
  return listCursors(conversation)
}
