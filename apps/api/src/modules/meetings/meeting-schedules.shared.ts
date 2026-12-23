import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'

const DEFAULT_WORKING_DAYS = [1, 2, 3, 4, 5]

export const scheduleInclude = {
  teams: { select: { id: true, teamId: true } },
  participants: { select: { id: true, userId: true } },
  exceptions: { orderBy: { date: 'asc' as const } },
} as const

export type ScheduleWithRelations = Prisma.MeetingScheduleGetPayload<{
  include: typeof scheduleInclude
}>

export async function lockMeetingSchedule(tx: Prisma.TransactionClient, id: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM meeting_schedules WHERE id = ${id} AND "deletedAt" IS NULL FOR UPDATE
  `
  return rows.length > 0
}

function canManageScheduleWhere(id: string, userId: string, role: string) {
  if (role === 'OWNER') return { id, deletedAt: null }
  if (role === 'HR') return { id, deletedAt: null, createdById: userId }
  return { id: '__forbidden__', deletedAt: null }
}

export async function getEditableSchedule(args: { id: string; userId: string; role: string }) {
  if (args.role !== 'OWNER' && args.role !== 'HR') return null
  return prisma.meetingSchedule.findFirst({
    where: canManageScheduleWhere(args.id, args.userId, args.role),
    include: scheduleInclude,
  })
}

export function normalizeWorkingDays(input: unknown): number[] {
  if (!Array.isArray(input)) return DEFAULT_WORKING_DAYS
  const valid = input
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value >= 0 && value <= 6)
  const unique = [...new Set(valid)].sort((a, b) => a - b)
  return unique.length > 0 ? unique : DEFAULT_WORKING_DAYS
}

export function toScheduleInfo(schedule: ScheduleWithRelations) {
  const scheduleTeams = schedule.teams ?? []
  const teamIds =
    scheduleTeams.length > 0
      ? scheduleTeams.map((team) => team.teamId)
      : schedule.teamId
        ? [schedule.teamId]
        : []

  return {
    ...schedule,
    teamIds,
    workingDays: normalizeWorkingDays(schedule.workingDays),
  }
}
