import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'

export async function claimExternalImportSlot(id: string, leaseToken: string) {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(731804261)`
    const importing = await tx.externalMeetingRecording.count({
      where: { state: 'importing', leaseUntil: { gt: new Date() }, id: { not: id } },
    })
    if (importing >= 2) return false
    const claimed = await tx.externalMeetingRecording.updateMany({
      where: { id, leaseToken },
      data: { state: 'importing', importAttempts: { increment: 1 }, error: null },
    })
    return claimed.count > 0
  })
}
