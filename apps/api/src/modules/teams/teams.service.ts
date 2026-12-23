import type { Prisma } from '@prisma/client'
import type { TeamInfo } from '@agencyos/types'
import { BD_ROLES } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'

export class InvalidTeamUsersError extends Error {
  constructor(message = 'Team lead and members must be active BD or Builder users') {
    super(message)
    this.name = 'InvalidTeamUsersError'
  }
}

export class TeamNotFoundError extends Error {
  constructor() {
    super('Team not found')
    this.name = 'TeamNotFoundError'
  }
}

const memberUserSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  role: true,
  avatarUrl: true,
} as const

const teamInclude = {
  teamLead: { select: memberUserSelect },
  members: { include: { user: { select: memberUserSelect } } },
} as const

type TeamWithRelations = Prisma.TeamGetPayload<{ include: typeof teamInclude }>

function toTeamInfo(team: TeamWithRelations): TeamInfo {
  return {
    id: team.id,
    name: team.name,
    teamLead: team.teamLead,
    members: team.members.map((m) => m.user),
    createdAt: team.createdAt.toISOString(),
  }
}

async function assertValidTeamUsers(tx: Prisma.TransactionClient, ids: string[]) {
  const unique = [...new Set(ids)]
  const count = await tx.user.count({
    where: {
      id: { in: unique },
      status: 'ACTIVE',
      role: { in: [...BD_ROLES, 'BUILDER'] },
      deletedAt: null,
    },
  })
  if (count !== unique.length) throw new InvalidTeamUsersError()
}

export async function listTeams(): Promise<TeamInfo[]> {
  const teams = await prisma.team.findMany({
    where: { deletedAt: null },
    include: teamInclude,
    orderBy: { createdAt: 'desc' },
  })
  return teams.map(toTeamInfo)
}

export async function createTeam(input: {
  name: string
  teamLeadId: string
  memberIds: string[]
  createdById: string
}): Promise<TeamInfo> {
  const memberIds = [...new Set(input.memberIds)].filter((id) => id !== input.teamLeadId)
  const team = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await assertValidTeamUsers(tx, [input.teamLeadId, ...memberIds])
    return tx.team.create({
      data: {
        name: input.name,
        teamLeadId: input.teamLeadId,
        createdById: input.createdById,
        members: { create: memberIds.map((userId) => ({ userId })) },
      },
      include: teamInclude,
    })
  })
  return toTeamInfo(team)
}

export async function updateTeam(
  id: string,
  input: { name?: string; teamLeadId?: string; memberIds?: string[] },
): Promise<TeamInfo> {
  const team = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const existing = await tx.team.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, teamLeadId: true },
    })
    if (!existing) throw new TeamNotFoundError()

    const nextLead = input.teamLeadId ?? existing.teamLeadId

    if (input.name !== undefined || input.teamLeadId !== undefined) {
      if (input.teamLeadId !== undefined) await assertValidTeamUsers(tx, [nextLead])
      await tx.team.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.teamLeadId !== undefined ? { teamLeadId: nextLead } : {}),
        },
      })
    }

    if (input.memberIds !== undefined) {
      const memberIds = [...new Set(input.memberIds)].filter((m: string) => m !== nextLead)
      await assertValidTeamUsers(tx, [nextLead, ...memberIds])
      await tx.teamMember.deleteMany({ where: { teamId: id } })
      if (memberIds.length > 0) {
        await tx.teamMember.createMany({
          data: memberIds.map((userId) => ({ teamId: id, userId })),
        })
      }
    } else if (input.teamLeadId !== undefined) {
      await tx.teamMember.deleteMany({ where: { teamId: id, userId: nextLead } })
    }

    return tx.team.findUniqueOrThrow({ where: { id }, include: teamInclude })
  })
  return toTeamInfo(team)
}

export async function softDeleteTeam(id: string): Promise<void> {
  const team = await prisma.team.findFirst({ where: { id, deletedAt: null }, select: { id: true } })
  if (!team) throw new TeamNotFoundError()
  await prisma.team.update({ where: { id }, data: { deletedAt: new Date() } })
}

export async function getTeamMemberIds(teamId: string): Promise<string[]> {
  const team = await prisma.team.findFirst({
    where: { id: teamId, deletedAt: null },
    select: { teamLeadId: true, members: { select: { userId: true } } },
  })
  if (!team) return []
  return [team.teamLeadId, ...team.members.map((m: { userId: string }) => m.userId)]
}
