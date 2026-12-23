import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { signAllAvatars } from '../../shared/lib/avatar'
import { logger } from '../../shared/lib/logger'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'

const DM_INCLUDE = {
  members: {
    select: {
      userId: true,
      user: { select: USER_PUBLIC_SELECT },
    },
  },
} as const

function pairLockKey(a: string, b: string): string {
  const [lo, hi] = [a, b].sort()
  return `dm:${lo}:${hi}`
}

async function findExistingDm(userIdA: string, userIdB: string) {
  return prisma.conversation.findFirst({
    where: {
      type: 'DIRECT',
      deletedAt: null,
      AND: [{ members: { some: { userId: userIdA } } }, { members: { some: { userId: userIdB } } }],
    },
    include: DM_INCLUDE,
  })
}

export async function findOrCreateDm(callerId: string, otherUserId: string) {
  if (callerId === otherUserId) {
    const err = new Error('cannot DM yourself') as Error & { status?: number }
    err.status = 400
    throw err
  }

  const other = await prisma.user.findUnique({
    where: { id: otherUserId },
    select: { id: true, deletedAt: true },
  })
  if (!other || other.deletedAt) {
    const err = new Error('user not found') as Error & { status?: number }
    err.status = 404
    throw err
  }

  const existing = await findExistingDm(callerId, otherUserId)
  if (existing) return signAllAvatars(existing)

  const key = pairLockKey(callerId, otherUserId)
  const created = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, key)

    const again = await tx.conversation.findFirst({
      where: {
        type: 'DIRECT',
        deletedAt: null,
        AND: [
          { members: { some: { userId: callerId } } },
          { members: { some: { userId: otherUserId } } },
        ],
      },
      include: DM_INCLUDE,
    })
    if (again) return again

    return tx.conversation.create({
      data: {
        type: 'DIRECT',
        platform: 'DIRECT',
        createdById: callerId,
        members: {
          create: [
            { userId: callerId, addedById: callerId },
            { userId: otherUserId, addedById: callerId },
          ],
        },
      },
      include: DM_INCLUDE,
    })
  })

  logger.info({ dmId: created.id, callerId, otherUserId }, 'DM find-or-create')
  return signAllAvatars(created)
}

export async function getDm(dmId: string) {
  const dm = await prisma.conversation.findFirst({
    where: { id: dmId, type: 'DIRECT', deletedAt: null },
    include: DM_INCLUDE,
  })
  return dm ? signAllAvatars(dm) : null
}
