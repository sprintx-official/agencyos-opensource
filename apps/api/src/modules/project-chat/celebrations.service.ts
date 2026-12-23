import type { CelebrationKind, CelebrationMetadata } from '@agencyos/types'
import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { signAllAvatars } from '../../shared/lib/avatar'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { bumpUpdatedSeq, nextSeq } from '../chat-sync/seq'
import { toSeqNumber } from '../../shared/socket/conversation-message-create'
import { room } from '../../shared/socket/conversation-message-shared'

const DEBOUNCE_WINDOW_MS = 60 * 1000

interface PostCelebrationInput {
  projectId: string
  kind: CelebrationKind
  actorId: string
  subjectId: string
  subjectName: string
}

export async function postCelebration(input: PostCelebrationInput): Promise<void> {
  try {
    const conversation = await prisma.conversation.findFirst({
      where: { projectId: input.projectId, type: 'PROJECT_CHAT', deletedAt: null },
      select: { id: true, accountId: true },
    })
    if (!conversation) return

    const windowStart = new Date(Date.now() - DEBOUNCE_WINDOW_MS)
    const recent = await prisma.message.findFirst({
      where: {
        conversationId: conversation.id,
        messageType: 'SYSTEM',
        deletedAt: null,
        sentAt: { gte: windowStart },
      },
      orderBy: { sentAt: 'desc' },
    })

    if (
      recent &&
      (recent.metadata as Partial<CelebrationMetadata>)?.celebrationKind === input.kind
    ) {
      const existing = recent.metadata as CelebrationMetadata
      const merged: CelebrationMetadata = {
        ...existing,
        groupedCount: (existing.groupedCount ?? 1) + 1,
      }
      const updated = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const row = await tx.message.update({
          where: { id: recent.id },
          data: { metadata: merged as unknown as object },
          include: {
            sender: { select: USER_PUBLIC_SELECT },
            reactions: { include: { user: { select: USER_PUBLIC_SELECT } } },
          },
        })
        return { ...row, updatedSeq: await bumpUpdatedSeq(tx, conversation.id, recent.id) }
      })
      const signedUpdate = await signAllAvatars(updated)
      const updatedMessage = {
        ...signedUpdate,
        serverSeq: toSeqNumber(updated.serverSeq),
        updatedSeq: toSeqNumber(updated.updatedSeq),
      }
      try {
        const { getIO } = await import('../../shared/socket')
        getIO().to(room(conversation.id)).emit('chat:message:updated', updatedMessage)
      } catch (emitErr) {
        logger.warn({ err: emitErr, projectId: input.projectId }, 'celebration emit failed')
      }
      return
    }

    const metadata: CelebrationMetadata = {
      kind: 'celebration',
      celebrationKind: input.kind,
      actorId: input.actorId,
      subjectId: input.subjectId,
      subjectName: input.subjectName,
    }

    const created = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const seq = await nextSeq(tx, conversation.id)
      return tx.message.create({
        data: {
          conversationId: conversation.id,
          accountId: conversation.accountId,
          senderType: 'TEAM_MEMBER',
          senderId: input.actorId,
          content: '',
          platform: 'PROJECT_CHAT',
          messageType: 'SYSTEM',
          sentAt: new Date(),
          projectId: input.projectId,
          metadata: metadata as unknown as object,
          serverSeq: seq,
          updatedSeq: seq,
        },
        include: {
          sender: { select: USER_PUBLIC_SELECT },
          reactions: { include: { user: { select: USER_PUBLIC_SELECT } } },
        },
      })
    })
    const signed = await signAllAvatars(created)
    const message = {
      ...signed,
      serverSeq: toSeqNumber(created.serverSeq),
      updatedSeq: toSeqNumber(created.updatedSeq),
    }

    try {
      const { getIO } = await import('../../shared/socket')
      const io = getIO()
      io.to(room(conversation.id)).emit('chat:message', message)
    } catch (emitErr) {
      logger.warn({ err: emitErr, projectId: input.projectId }, 'celebration emit failed')
    }
  } catch (err) {
    logger.error({ err, input }, 'postCelebration failed')
  }
}
