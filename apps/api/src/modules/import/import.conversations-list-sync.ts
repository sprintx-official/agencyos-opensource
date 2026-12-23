import { prisma } from '../../shared/lib/prisma'

interface ConversationSyncFields {
  headSeq: number
  lastReadSeq: number
  isMember: boolean
}

export async function conversationSyncFields(
  rows: {
    id: string
    projectId?: string | null
    msgSeq?: bigint
    members?: { userId: string }[]
  }[],
  userId: string,
): Promise<Map<string, ConversationSyncFields>> {
  const ids = rows.map((r) => r.id)
  const projectIds = [...new Set(rows.flatMap((r) => (r.projectId ? [r.projectId] : [])))]
  const [reads, projectMembers] = await Promise.all([
    prisma.conversationRead.findMany({
      where: { userId, conversationId: { in: ids } },
      select: { conversationId: true, lastReadSeq: true },
    }),
    projectIds.length > 0
      ? prisma.projectMember.findMany({
          where: { userId, projectId: { in: projectIds } },
          select: { projectId: true },
        })
      : Promise.resolve([] as { projectId: string }[]),
  ])
  const readSeq = new Map<string, number>(
    reads.map((r: { conversationId: string; lastReadSeq: bigint }) => [
      r.conversationId,
      Number(r.lastReadSeq),
    ]),
  )
  const memberOf = new Set(projectMembers.map((m: { projectId: string }) => m.projectId))
  return new Map(
    rows.map((r) => [
      r.id,
      {
        headSeq: Number(r.msgSeq ?? 0n),
        lastReadSeq: readSeq.get(r.id) ?? 0,
        isMember:
          (r.members ?? []).some((m) => m.userId === userId) ||
          (!!r.projectId && memberOf.has(r.projectId)),
      },
    ]),
  )
}
