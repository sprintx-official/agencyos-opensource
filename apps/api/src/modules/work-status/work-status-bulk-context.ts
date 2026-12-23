import type { UserRole } from '@prisma/client'
import type { UserSummary } from '@agencyos/types'
import type { BulkBenchPreviewInput } from '@agencyos/validation'
import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { WorkStatusError } from './work-status.service'
import { getBulkBenchPeriod } from './work-status-bulk-period'
import { resolveBulkTargetIds } from './work-status-permissions'

export interface WorkStatusActor {
  userId: string
  role: UserRole
}

interface BulkBenchContext {
  period: ReturnType<typeof getBulkBenchPeriod>
  targetIds: string[]
  users: UserSummary[]
  teamLeadId: string | null
}

export async function resolveBulkBenchContext(
  actor: WorkStatusActor,
  input: BulkBenchPreviewInput,
): Promise<BulkBenchContext> {
  const period = getBulkBenchPeriod(input.anchorDate, input.period)
  let teamLeadId: string | null = null
  let targetIds: string[]

  if (input.action === 'DECLARE_SELF') {
    const leadsTeam = await prisma.team.findFirst({
      where: { teamLeadId: actor.userId, deletedAt: null },
      select: { id: true },
    })
    if (!leadsTeam) {
      throw new WorkStatusError('FORBIDDEN', 'Only a Team Lead can declare bench by period')
    }
    targetIds = [actor.userId]
  } else {
    const team = await prisma.team.findFirst({
      where: { id: input.teamId, deletedAt: null },
      select: {
        teamLeadId: true,
        members: { select: { userId: true } },
      },
    })
    if (!team) throw new WorkStatusError('NOT_FOUND', 'Team not found')
    teamLeadId = team.teamLeadId
    try {
      targetIds = resolveBulkTargetIds({
        actor,
        team: {
          teamLeadId: team.teamLeadId,
          memberIds: team.members.map((member: { userId: string }) => member.userId),
        },
        action: input.action,
        scope: input.scope,
        userId: input.userId,
      })
    } catch (error) {
      throw new WorkStatusError(
        'FORBIDDEN',
        error instanceof Error ? error.message : 'You cannot manage bench for this team',
      )
    }
  }

  const users = (await prisma.user.findMany({
    where: { id: { in: targetIds }, deletedAt: null },
    select: { ...USER_PUBLIC_SELECT, role: true, status: true },
    orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
  })) as UserSummary[]

  return { period, targetIds, users, teamLeadId }
}
