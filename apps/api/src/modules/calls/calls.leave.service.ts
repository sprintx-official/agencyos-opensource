import { closeHuddleSession, endHuddle } from './calls.service'
import { requireHuddleOrThrow, assertHuddleConversationAccess } from './calls.access'
import { safeEmit } from './calls.socket-emit'

export async function leaveHuddle(args: {
  huddleId: string
  userId: string
  role: string
}): Promise<void> {
  const huddle = await requireHuddleOrThrow(args.huddleId)

  await assertHuddleConversationAccess(args.userId, args.role, huddle.conversationId)

  const closed = await closeHuddleSession({ huddleId: args.huddleId, userId: args.userId })

  if (closed) {
    safeEmit(
      huddle.conversationId,
      'call:participant_left',
      { huddleId: huddle.id, userId: args.userId },
      { huddleId: huddle.id },
      'leaveHuddle: emit participant_left failed',
    )
  }

  // Only a caller cleaning up its own failed dial skips the `closed` gate; otherwise the huddle stays ACTIVE and later calls never ring.
  if (!closed && args.userId !== huddle.startedById) return
  if (huddle.status !== 'ACTIVE') return

  await endHuddle(huddle.id, { requireNoOpenSessions: true })
}
