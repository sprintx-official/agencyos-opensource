import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { CallsAuthError, CallsNotFoundError, openHuddleSession } from './calls.service'
import { assertHuddleConversationAccess } from './calls.access'
import { startAutoRecordingForHuddle } from './calls.recording.service'
import { safeEmit } from './calls.socket-emit'

interface ConfirmHuddleJoinedInput {
  huddleId: string
  userId: string
  role: string
}

interface ConfirmHuddleJoinedResult {
  opened: boolean
}

export async function confirmHuddleJoined(
  input: ConfirmHuddleJoinedInput,
): Promise<ConfirmHuddleJoinedResult> {
  if (input.role === 'CLIENT') {
    throw new CallsAuthError('Calls are available to team members only')
  }

  const huddle = await prisma.huddle.findUnique({
    where: { id: input.huddleId },
    select: {
      id: true,
      conversationId: true,
      status: true,
      meeting: { select: { scheduleId: true } },
    },
  })
  if (!huddle) throw new CallsNotFoundError('Huddle not found')
  if (huddle.status !== 'ACTIVE') throw new CallsNotFoundError('Huddle has ended')

  await assertHuddleConversationAccess(input.userId, input.role, huddle.conversationId)

  const opened = await openHuddleSession({ huddleId: huddle.id, userId: input.userId })

  if (opened) {
    safeEmit(
      huddle.conversationId,
      'call:participant_joined',
      { huddleId: huddle.id, userId: input.userId },
      { huddleId: huddle.id },
      'confirmHuddleJoined: emit joined failed',
    )
  }

  if (huddle.meeting?.scheduleId) {
    await startAutoRecordingForHuddle({
      huddleId: huddle.id,
      userId: input.userId,
    }).catch((err) => {
      logger.warn(
        { err, huddleId: huddle.id, userId: input.userId },
        'huddle auto-record failed after join confirmation',
      )
    })
  }

  return { opened }
}
