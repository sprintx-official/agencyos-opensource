import type { Prisma } from '@prisma/client'
import { isBdEquivalent } from '@agencyos/types'

export function conversationVisibilityWhere(
  userId: string,
  role: string,
): Prisma.ConversationWhereInput {
  const channel = { type: 'CHANNEL' as const, members: { some: { userId } } }
  const direct = { type: 'DIRECT' as const, members: { some: { userId } } }

  if (role === 'OWNER') {
    return {
      OR: [{ type: { in: ['IMPORTED', 'PROJECT_CHAT'] } }, channel, direct],
    }
  }
  if (role === 'BD_MANAGER') {
    return {
      OR: [
        { type: { in: ['IMPORTED', 'PROJECT_CHAT'] }, accountId: { not: null } },
        channel,
        direct,
      ],
    }
  }
  if (isBdEquivalent(role)) {
    return {
      OR: [
        {
          type: { in: ['IMPORTED', 'PROJECT_CHAT'] },
          account: { OR: [{ createdById: userId }, { assignments: { some: { userId } } }] },
        },
        channel,
        direct,
      ],
    }
  }
  if (role === 'BUILDER' || role === 'TEAM_LEAD' || role === 'HR') {
    return {
      OR: [{ type: 'PROJECT_CHAT', project: { members: { some: { userId } } } }, channel, direct],
    }
  }
  return { id: { in: [] } }
}
