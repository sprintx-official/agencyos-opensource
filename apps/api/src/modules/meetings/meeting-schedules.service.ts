import type { MeetingType, Prisma } from '@prisma/client'
import { BD_ROLES } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { getTeamMemberIds } from '../teams/teams.service'
import { generateMeetingScheduleOccurrences } from './meeting-schedule-occurrences.service'
import {
  getEditableSchedule,
  normalizeWorkingDays,
  scheduleInclude,
  toScheduleInfo,
} from './meeting-schedules.shared'

export { generateMeetingScheduleOccurrences } from './meeting-schedule-occurrences.service'
export {
  createGlobalException,
  createScheduleException,
  deleteGlobalException,
  deleteScheduleException,
  listScheduleExceptions,
} from './meeting-schedule-exceptions.service'
export { normalizeWorkingDays, toScheduleInfo } from './meeting-schedules.shared'

export class ScheduleParticipantsError extends Error {
  constructor(message = 'Select a team or at least one participant') {
    super(message)
    this.name = 'ScheduleParticipantsError'
  }
}

export class ScheduleTeamError extends Error {
  constructor(message = 'Team not found') {
    super(message)
    this.name = 'ScheduleTeamError'
  }
}

export class ScheduleDateRangeError extends Error {
  constructor(message = 'End date must be on or after start date') {
    super(message)
    this.name = 'ScheduleDateRangeError'
  }
}

interface ScheduleInput {
  title: string
  meetingType: MeetingType
  sessionLabel?: string | null
  agendaText?: string | null
  timezone: string
  startDate: string
  endDate?: string | null
  startTimeLocal: string
  durationMinutes: number
  workingDays: number[]
  teamId?: string | null
  teamIds?: string[]
  participantUserIds: string[]
  isActive?: boolean
}

type ScheduleUpdateInput = Partial<ScheduleInput>

function nullableText(value: string | null | undefined): string | null {
  const trimmed = typeof value === 'string' ? value.trim() : ''
  return trimmed || null
}

function uniqueIds(ids: Array<string | null | undefined>): string[] {
  return [...new Set(ids.map((id) => (typeof id === 'string' ? id.trim() : '')).filter(Boolean))]
}

async function resolveParticipantIds(teamIds: string[], directIds: string[]): Promise<string[]> {
  if (teamIds.length > 0) {
    const teams = await prisma.team.findMany({
      where: { id: { in: teamIds }, deletedAt: null },
      select: { id: true },
    })
    if (teams.length !== teamIds.length) throw new ScheduleTeamError()
  }
  let teamMemberIds: string[] = []
  for (const teamId of teamIds) {
    teamMemberIds = [...teamMemberIds, ...(await getTeamMemberIds(teamId))]
  }
  const participantIds = uniqueIds([...teamMemberIds, ...directIds])
  if (participantIds.length === 0) throw new ScheduleParticipantsError()
  return participantIds
}

function teamIdsFromInput(input: { teamId?: string | null; teamIds?: string[] }): string[] {
  if (input.teamIds !== undefined) return uniqueIds(input.teamIds)
  const teamId = nullableText(input.teamId)
  return teamId ? [teamId] : []
}

async function assertActiveScheduleUsers(tx: Prisma.TransactionClient, userIds: string[]) {
  const eligibleRoles = ['OWNER', 'HR', ...BD_ROLES, 'BUILDER'] as const
  const count = await tx.user.count({
    where: {
      id: { in: userIds },
      status: 'ACTIVE',
      role: { in: [...eligibleRoles] },
      deletedAt: null,
    },
  })
  if (count === userIds.length) return

  const users = await tx.user.findMany({
    where: { id: { in: userIds }, deletedAt: null },
    select: { id: true, firstName: true, lastName: true, status: true, role: true },
  })
  const usersById = new Map(users.map((user) => [user.id, user]))
  const issues = userIds.flatMap((id) => {
    const user = usersById.get(id)
    if (!user) return 'An account is unavailable'
    const name = `${user.firstName} ${user.lastName}`.trim()
    if (user.status !== 'ACTIVE') return `${name} (inactive account)`
    if (!eligibleRoles.includes(user.role)) return `${name} (ineligible role)`
    return []
  })
  throw new ScheduleParticipantsError(
    issues.length
      ? `Remove ineligible participants: ${[...new Set(issues)].join(', ')}`
      : 'Invalid schedule participants',
  )
}

function updateDataFromInput(input: ScheduleUpdateInput): Prisma.MeetingScheduleUpdateInput {
  const data: Prisma.MeetingScheduleUpdateInput = {}
  if (input.title !== undefined) data.title = input.title.trim()
  if (input.meetingType !== undefined) data.meetingType = input.meetingType
  if (input.sessionLabel !== undefined) data.sessionLabel = nullableText(input.sessionLabel)
  if (input.agendaText !== undefined) data.agendaText = nullableText(input.agendaText)
  if (input.timezone !== undefined) data.timezone = input.timezone.trim()
  if (input.startDate !== undefined) data.startDate = input.startDate
  if (input.endDate !== undefined) data.endDate = nullableText(input.endDate)
  if (input.startTimeLocal !== undefined) data.startTimeLocal = input.startTimeLocal
  if (input.durationMinutes !== undefined) data.durationMinutes = input.durationMinutes
  if (input.workingDays !== undefined) data.workingDays = normalizeWorkingDays(input.workingDays)
  if (input.isActive !== undefined) data.isActive = input.isActive
  return data
}

async function cancelFutureGeneratedOccurrencesForSchedule(
  tx: Prisma.TransactionClient,
  scheduleId: string,
) {
  await tx.meeting.updateMany({
    where: {
      scheduleId,
      scheduleOccurrenceKey: { not: null },
      startTime: { gt: new Date() },
      actualStartTime: null,
      recordingStorageKey: null,
      deletedAt: null,
      huddle: null,
    },
    data: { deletedAt: new Date() },
  })
}

async function generateOccurrencesForActiveSchedule(schedule: {
  id: string
  isActive: boolean
  deletedAt?: Date | null
}): Promise<void> {
  if (!schedule.isActive || schedule.deletedAt) return
  await generateMeetingScheduleOccurrences({ scheduleId: schedule.id })
}

export async function listMeetingSchedules(ctx: { userId: string; role: string }) {
  const where =
    ctx.role === 'OWNER'
      ? { deletedAt: null }
      : {
          deletedAt: null,
          OR: [{ createdById: ctx.userId }, { participants: { some: { userId: ctx.userId } } }],
        }

  const schedules = await prisma.meetingSchedule.findMany({
    where,
    include: scheduleInclude,
    orderBy: [{ isActive: 'desc' }, { startTimeLocal: 'asc' }],
  })
  return schedules.map(toScheduleInfo)
}

export async function getMeetingSchedule(args: { id: string; userId: string; role: string }) {
  const schedule = await getEditableSchedule(args)
  return schedule ? toScheduleInfo(schedule) : null
}

export async function createMeetingSchedule(args: { input: ScheduleInput; createdById: string }) {
  const teamIds = teamIdsFromInput(args.input)
  const teamId = teamIds[0] ?? null
  const participantIds = await resolveParticipantIds(teamIds, args.input.participantUserIds ?? [])
  const conversationMemberIds = uniqueIds([...participantIds, args.createdById])

  const schedule = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await assertActiveScheduleUsers(tx, participantIds)
    const conversation = await tx.conversation.create({
      data: {
        type: 'CHANNEL',
        title: args.input.title.trim(),
        createdById: args.createdById,
        members: {
          create: conversationMemberIds.map((userId) => ({
            userId,
            addedById: args.createdById,
          })),
        },
      },
      select: { id: true },
    })

    return tx.meetingSchedule.create({
      data: {
        title: args.input.title.trim(),
        meetingType: args.input.meetingType,
        sessionLabel: nullableText(args.input.sessionLabel),
        agendaText: nullableText(args.input.agendaText),
        timezone: args.input.timezone.trim(),
        startDate: args.input.startDate,
        endDate: nullableText(args.input.endDate),
        startTimeLocal: args.input.startTimeLocal,
        durationMinutes: args.input.durationMinutes,
        workingDays: normalizeWorkingDays(args.input.workingDays),
        teamId,
        conversationId: conversation.id,
        createdById: args.createdById,
        isActive: args.input.isActive ?? true,
        teams: { create: teamIds.map((teamId) => ({ teamId })) },
        participants: { create: participantIds.map((userId) => ({ userId })) },
      },
      include: scheduleInclude,
    })
  })

  await generateOccurrencesForActiveSchedule(schedule)

  return toScheduleInfo(schedule)
}

export async function updateMeetingSchedule(args: {
  id: string
  input: ScheduleUpdateInput
  userId: string
  role: string
}) {
  const existing = await getEditableSchedule(args)
  if (!existing) return null

  if (args.input.isActive === false && Object.keys(args.input).length === 1) {
    return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const schedule = await tx.meetingSchedule.update({
        where: { id: args.id, deletedAt: null },
        data: { isActive: false },
        include: scheduleInclude,
      })
      await cancelFutureGeneratedOccurrencesForSchedule(tx, args.id)
      return toScheduleInfo(schedule)
    })
  }

  const nextStartDate = args.input.startDate ?? existing.startDate
  const nextEndDate =
    args.input.endDate !== undefined ? nullableText(args.input.endDate) : existing.endDate
  if (nextEndDate && nextEndDate < nextStartDate) {
    throw new ScheduleDateRangeError()
  }

  const existingTeams: Array<{ teamId: string }> = existing.teams ?? []
  const existingTeamIds: string[] =
    existingTeams.length > 0
      ? existingTeams.map((team) => team.teamId)
      : existing.teamId
        ? [existing.teamId]
        : []
  const nextTeamIds =
    args.input.teamIds === undefined && args.input.teamId === undefined
      ? existingTeamIds
      : teamIdsFromInput(args.input)
  const nextTeamId = nextTeamIds[0] ?? null
  const directIds =
    args.input.participantUserIds === undefined
      ? existing.participants.map((participant: { userId: string }) => participant.userId)
      : args.input.participantUserIds
  const participantIds = await resolveParticipantIds(nextTeamIds, directIds)
  const conversationMemberIds = uniqueIds([...participantIds, existing.createdById])
  const prevConversationMemberIds = uniqueIds([
    ...existing.participants.map((participant: { userId: string }) => participant.userId),
    existing.createdById,
  ])
  const staleConversationMemberIds = prevConversationMemberIds.filter(
    (userId) => !conversationMemberIds.includes(userId),
  )

  const schedule = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await assertActiveScheduleUsers(tx, participantIds)

    await tx.meetingScheduleParticipant.deleteMany({ where: { scheduleId: args.id } })
    if (args.input.teamIds !== undefined || args.input.teamId !== undefined) {
      await tx.meetingScheduleTeam.deleteMany({ where: { scheduleId: args.id } })
      if (nextTeamIds.length > 0) {
        await tx.meetingScheduleTeam.createMany({
          data: nextTeamIds.map((teamId) => ({ scheduleId: args.id, teamId })),
          skipDuplicates: true,
        })
      }
    }
    if (staleConversationMemberIds.length > 0) {
      await tx.conversationMember.deleteMany({
        where: {
          conversationId: existing.conversationId,
          userId: { in: staleConversationMemberIds },
        },
      })
    }
    await tx.meetingScheduleParticipant.createMany({
      data: participantIds.map((userId) => ({ scheduleId: args.id, userId })),
    })
    await tx.conversationMember.createMany({
      data: conversationMemberIds.map((userId) => ({
        conversationId: existing.conversationId,
        userId,
        addedById: existing.createdById,
      })),
      skipDuplicates: true,
    })

    const data = updateDataFromInput(args.input)
    if (args.input.teamIds !== undefined || args.input.teamId !== undefined) {
      data.team = nextTeamId ? { connect: { id: nextTeamId } } : { disconnect: true }
    }
    if (args.input.title !== undefined) {
      await tx.conversation.updateMany({
        where: { id: existing.conversationId, type: 'CHANNEL', deletedAt: null },
        data: { title: args.input.title.trim() },
      })
    }
    const schedule = await tx.meetingSchedule.update({
      where: { id: args.id },
      data,
      include: scheduleInclude,
    })
    if (data.isActive === false) {
      await cancelFutureGeneratedOccurrencesForSchedule(tx, args.id)
    }
    return schedule
  })

  await generateOccurrencesForActiveSchedule(schedule)

  return toScheduleInfo(schedule)
}

export async function softDeleteMeetingSchedule(args: {
  id: string
  userId: string
  role: string
}) {
  const existing = await getEditableSchedule(args)
  if (!existing) return false
  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.meetingSchedule.update({
      where: { id: args.id },
      data: { deletedAt: new Date(), isActive: false },
    })
    await cancelFutureGeneratedOccurrencesForSchedule(tx, args.id)
  })
  return true
}
