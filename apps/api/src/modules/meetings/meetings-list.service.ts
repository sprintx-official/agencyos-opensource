import type { MeetingPlatform, MeetingType, Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { getTeamMemberIds } from '../teams/teams.service'
import { meetingInclude, roleWhereClause } from './meetings.service'

function appendAnd(where: Prisma.MeetingWhereInput, condition: Prisma.MeetingWhereInput) {
  const current = Array.isArray(where.AND) ? where.AND : []
  where.AND = [...current, condition]
}

export async function listMeetings(params: {
  userId: string
  role: string
  page: number
  limit: number
  search?: string
  accountId?: string
  projectId?: string
  meetingType?: MeetingType
  platform?: MeetingPlatform
  dateFrom?: Date
  dateTo?: Date
  upcoming?: boolean
  past?: boolean
  hasTranscript?: boolean
  hasRecording?: boolean
  scheduled?: boolean
  scheduleId?: string
  participantUserId?: string
  participantTeamId?: string
  participantContactId?: string
}) {
  const { userId, role, page, limit } = params
  const skip = (page - 1) * limit

  const where: Prisma.MeetingWhereInput = {
    deletedAt: null,
    ...roleWhereClause(userId, role),
  }

  if (params.search) {
    const contains = { contains: params.search, mode: 'insensitive' as const }
    appendAnd(where, {
      OR: [
        { title: contains },
        { sessionLabel: contains },
        { account: { name: contains } },
        { project: { name: contains } },
        {
          attendees: {
            some: {
              OR: [
                { externalName: contains },
                { user: { is: { OR: [{ firstName: contains }, { lastName: contains }] } } },
                { accountContact: { is: { name: contains } } },
              ],
            },
          },
        },
      ],
    })
  }

  if (params.accountId) where.accountId = params.accountId
  if (params.projectId) where.projectId = params.projectId
  if (params.meetingType) where.meetingType = params.meetingType
  if (params.platform) where.platform = params.platform

  const now = new Date()
  if (params.upcoming) appendAnd(where, { startTime: { gt: now } })
  if (params.past) appendAnd(where, { startTime: { lte: now } })
  if (params.dateFrom) appendAnd(where, { startTime: { gte: params.dateFrom } })
  if (params.dateTo) appendAnd(where, { startTime: { lte: params.dateTo } })
  if (params.hasTranscript) where.transcript = { not: null }
  if (params.hasRecording) where.recordingStorageKey = { not: null }
  if (params.scheduled) where.scheduleId = { not: null }
  if (params.scheduleId) where.scheduleId = params.scheduleId

  // ANDed so it can't overwrite roleWhereClause's own `attendees` scope (BUILDER).
  if (params.participantUserId) {
    appendAnd(where, { attendees: { some: { userId: params.participantUserId } } })
  }

  if (params.participantTeamId) {
    appendAnd(where, {
      attendees: { some: { userId: { in: await getTeamMemberIds(params.participantTeamId) } } },
    })
  }

  if (params.participantContactId) {
    appendAnd(where, {
      attendees: { some: { accountContactId: params.participantContactId } },
    })
  }

  const [meetings, total] = await Promise.all([
    prisma.meeting.findMany({
      where,
      include: {
        ...meetingInclude,
        actionItems: { select: { id: true } },
      },
      orderBy: { startTime: 'desc' },
      skip,
      take: limit,
    }),
    prisma.meeting.count({ where }),
  ])

  const data = meetings.map(({ actionItems, ...rest }: (typeof meetings)[number]) => ({
    ...rest,
    actionItemsCount: actionItems.length,
  }))

  return { data, total }
}
