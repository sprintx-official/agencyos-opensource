import type { Prisma } from '@prisma/client'
import { teamLedAssigneeWhere } from '../../shared/lib/team-access'

export function blockerAccessFilter(userId: string, role: string): Prisma.BlockerWhereInput {
  if (role === 'OWNER') return {}
  const accountScope: Prisma.AccountWhereInput =
    role === 'BD_MANAGER'
      ? {}
      : {
          OR: [{ createdById: userId }, { assignments: { some: { userId } } }],
        }
  return {
    OR: [
      { assignedToId: userId },
      { assignedById: userId },
      { project: { createdById: userId } },
      { project: { members: { some: { userId } } } },
      { project: { account: accountScope } },
      { account: accountScope },
      teamLedAssigneeWhere(userId),
    ],
  }
}
