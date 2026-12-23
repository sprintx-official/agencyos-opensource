import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { markRecipientJoined } from './calls.incoming.service'
import { isRemovedFromHuddle } from './calls.service'

export async function openHuddleSession(args: {
  huddleId: string
  userId: string
}): Promise<boolean> {
  if (await isRemovedFromHuddle(args.huddleId, args.userId)) return false

  const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.$executeRawUnsafe(
      `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`,
      `huddle-session:${args.huddleId}:${args.userId}`,
    )
    await tx.$executeRawUnsafe(
      `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`,
      `huddle-lifecycle:${args.huddleId}`,
    )

    const huddle = await tx.huddle.findUnique({
      where: { id: args.huddleId },
      select: { status: true },
    })
    if (!huddle || huddle.status !== 'ACTIVE') return 'ended'

    const recipient = await tx.huddleRecipient.findUnique({
      where: { huddleId_userId: { huddleId: args.huddleId, userId: args.userId } },
      select: { status: true },
    })
    if (recipient?.status === 'REMOVED') return 'removed'

    const existing = await tx.huddleSession.findFirst({
      where: { huddleId: args.huddleId, userId: args.userId, leftAt: null },
      select: { id: true },
    })
    if (existing) return 'existing'

    await tx.huddleSession.create({
      data: { huddleId: args.huddleId, userId: args.userId },
    })
    return 'opened'
  })

  if (result !== 'removed' && result !== 'ended')
    await markRecipientJoined(args.huddleId, args.userId)
  return result === 'opened'
}

export async function closeHuddleSession(args: {
  huddleId: string
  userId: string
}): Promise<boolean> {
  const result = await prisma.huddleSession.updateMany({
    where: { huddleId: args.huddleId, userId: args.userId, leftAt: null },
    data: { leftAt: new Date() },
  })
  return result.count > 0
}
