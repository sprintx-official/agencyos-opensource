import type { Server } from 'socket.io'
import { logger } from '../../shared/lib/logger'
import { prisma } from '../../shared/lib/prisma'
import { room } from '../../shared/socket/conversation-message-shared'
import { GHAZI_USER_ID } from './ghazi.constants'
import { enqueueGhaziReply, isGhaziEnabled } from './ghazi.queue'

export function maybeTriggerGhazi(params: {
  io: Server
  conversation: { id: string; type: string; projectId: string | null }
  mentionUserIds: string[]
  triggerMessageId: string
  content: string
  triggeredById: string
}): void {
  const { io, conversation, mentionUserIds, triggerMessageId, content, triggeredById } = params
  if (
    conversation.type !== 'PROJECT_CHAT' ||
    !conversation.projectId ||
    !isGhaziEnabled() ||
    !mentionUserIds.includes(GHAZI_USER_ID)
  ) {
    return
  }
  try {
    io.to(room(conversation.id)).emit('ghazi:typing', {
      conversationId: conversation.id,
      on: true,
    })
    void enqueueGhaziReply({
      conversationId: conversation.id,
      projectId: conversation.projectId,
      triggerMessageId,
      content,
      triggeredById,
    }).catch((err: unknown) => logger.error({ err }, 'ghazi enqueue failed'))
  } catch (err) {
    logger.error({ err }, 'ghazi trigger failed')
  }
}

// Anonymous per-message "Verify with Ghazi" — triggers a fact-check of one message
// without posting a user message. The triggerer is logged (audit), never surfaced.
export async function triggerGhaziFactCheck(params: {
  io: Server
  userId: string
  conversation: { id: string; type: string; projectId: string | null }
  targetMessageId: string
}): Promise<void> {
  const { io, userId, conversation, targetMessageId } = params
  if (conversation.type !== 'PROJECT_CHAT' || !conversation.projectId || !isGhaziEnabled()) return

  const target = await prisma.message.findFirst({
    where: { id: targetMessageId, conversationId: conversation.id, deletedAt: null },
    select: { id: true },
  })
  if (!target) return

  logger.info(
    { triggeredById: userId, targetMessageId, conversationId: conversation.id },
    'ghazi factcheck triggered',
  )
  try {
    io.to(room(conversation.id)).emit('ghazi:typing', { conversationId: conversation.id, on: true })
    await enqueueGhaziReply({
      conversationId: conversation.id,
      projectId: conversation.projectId,
      triggerMessageId: targetMessageId,
      content: '',
      mode: 'factcheck',
      targetMessageId,
      triggeredById: userId,
    })
  } catch (err) {
    logger.error({ err }, 'ghazi factcheck enqueue failed')
  }
}
