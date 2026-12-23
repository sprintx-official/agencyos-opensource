import type { Prisma } from '@prisma/client'
import type { UserPublic } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { blockerAccessFilter } from '../blockers/blockers.access'
import {
  effectiveMemberIds,
  getTeamMemberIds,
  range,
  type Actor,
  type DashboardPeriod,
  type ListStatus,
} from './team-lead-dashboard.service'

interface BlockerDTO {
  id: string
  title: string
  status: string
  blockerFrom: string | null
  dueDate: string | null
  project: { id: string; name: string } | null
  assignee: UserPublic
}

const BLOCKER_SELECT = {
  id: true,
  title: true,
  status: true,
  blockerFrom: true,
  dueDate: true,
  project: { select: { id: true, name: true } },
  assignedTo: { select: USER_PUBLIC_SELECT },
} satisfies Prisma.BlockerSelect

type BlockerRow = Prisma.BlockerGetPayload<{ select: typeof BLOCKER_SELECT }>

export async function getTeamBlockers(
  teamId: string,
  period: DashboardPeriod,
  date: Date,
  actor: Actor,
  memberId?: string,
  status: ListStatus = 'active',
): Promise<BlockerDTO[]> {
  const memberIds = effectiveMemberIds(await getTeamMemberIds(teamId), memberId)
  if (memberIds.length === 0) return []

  const { start, end } = range(period, date)
  // Unresolved blockers window by due date (or are undated); resolved window by resolvedAt.
  const open: Prisma.BlockerWhereInput = {
    status: { not: 'RESOLVED' },
    OR: [{ dueDate: { gte: start, lt: end } }, { dueDate: null }],
  }
  const resolved: Prisma.BlockerWhereInput = {
    status: 'RESOLVED',
    resolvedAt: { gte: start, lt: end },
  }
  const windowWhere: Prisma.BlockerWhereInput =
    status === 'completed' ? resolved : status === 'all' ? { OR: [open, resolved] } : open

  const rows: BlockerRow[] = await prisma.blocker.findMany({
    where: {
      assignedToId: { in: memberIds },
      deletedAt: null,
      AND: [blockerAccessFilter(actor.userId, actor.role), windowWhere],
    },
    select: BLOCKER_SELECT,
    orderBy: { dueDate: 'asc' },
  })

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    status: r.status,
    blockerFrom: r.blockerFrom,
    dueDate: r.dueDate ? r.dueDate.toISOString() : null,
    project: r.project,
    assignee: r.assignedTo,
  }))
}
