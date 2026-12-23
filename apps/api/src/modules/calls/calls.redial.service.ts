import type { CallKind } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { signAvatarUrl } from '../../shared/lib/avatar'
import { getIO } from '../../shared/socket/index'
import { ringConversationMembers } from '../../shared/socket/call-broadcast'

interface RedialHuddle {
  id: string
  conversationId: string
  callKind?: 'AUDIO' | 'VIDEO'
}

interface RedialInput {
  huddleId: string
  conversationId: string
  callKind: CallKind
  userId: string
}

async function reRingDirectHuddle(input: RedialInput): Promise<void> {
  const conversation = await prisma.conversation.findUnique({
    where: { id: input.conversationId },
    select: {
      id: true,
      title: true,
      type: true,
      projectId: true,
      accountId: true,
      deletedAt: true,
      project: { select: { name: true } },
    },
  })
  if (!conversation || conversation.type !== 'DIRECT') return

  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { id: true, firstName: true, lastName: true, avatarUrl: true },
  })
  if (!user) return

  await ringConversationMembers(
    getIO(),
    {
      id: conversation.id,
      type: conversation.type,
      projectId: conversation.projectId,
      accountId: conversation.accountId,
      deletedAt: conversation.deletedAt,
    },
    { title: conversation.title, projectName: conversation.project?.name ?? null },
    {
      huddleId: input.huddleId,
      conversationId: input.conversationId,
      callKind: input.callKind,
      projectId: conversation.projectId,
      startedBy: {
        id: user.id,
        name: `${user.firstName} ${user.lastName}`.trim() || user.id,
        avatarUrl: await signAvatarUrl(user.avatarUrl),
      },
    },
    input.userId,
  )
}

// Explicit huddle id means answering/joining an existing call, which must not re-ring.
export function reRingOnRedial(
  huddle: RedialHuddle,
  isNew: boolean,
  requestedHuddleId: string | undefined,
  userId: string,
): void {
  if (isNew || requestedHuddleId) return
  const input: RedialInput = {
    huddleId: huddle.id,
    conversationId: huddle.conversationId,
    callKind: huddle.callKind === 'VIDEO' ? 'video' : 'audio',
    userId,
  }
  void reRingDirectHuddle(input).catch((err) =>
    logger.warn({ err, huddleId: input.huddleId }, 'redial re-ring failed'),
  )
}
