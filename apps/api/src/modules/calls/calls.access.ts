import type { Huddle } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { CallsAuthError, CallsNotFoundError } from './calls.service'

export async function requireHuddleOrThrow(
  huddleId: string,
  notFoundMessage = 'Huddle not found',
): Promise<Huddle> {
  const huddle = await prisma.huddle.findUnique({ where: { id: huddleId } })
  if (!huddle) throw new CallsNotFoundError(notFoundMessage)
  return huddle
}

export async function assertHuddleConversationAccess(
  userId: string,
  role: string,
  conversationId: string,
): Promise<void> {
  const access = await checkConversationAccess(userId, role, conversationId, 'write')
  if (!access.ok) throw new CallsAuthError('Not authorised for this conversation')
}

export async function assertHuddleReadAccess(
  huddleId: string,
  user: { userId: string; role: string },
): Promise<void> {
  const huddle = await requireHuddleOrThrow(huddleId)
  const access = await checkConversationAccess(
    user.userId,
    user.role,
    huddle.conversationId,
    'read',
  )
  if (!access.ok) throw new CallsAuthError('Not authorised')
}
