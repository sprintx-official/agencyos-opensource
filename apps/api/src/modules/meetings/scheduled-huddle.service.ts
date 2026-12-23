import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { signAvatarUrl } from '../../shared/lib/avatar'
import { getIO } from '../../shared/socket'
import { ringUserIds } from '../../shared/socket/call-broadcast'
import { ensureScheduledHuddleCore } from './scheduled-huddle-core.service'
import { currentPolicy } from '../../shared/lib/policy'

export class ScheduledMeetingHuddleError extends Error {
  constructor(
    public code: 'NOT_FOUND' | 'FORBIDDEN' | 'CALLS_DISABLED' | 'HUDDLE_ENDED',
    message: string,
  ) {
    super(message)
    this.name = 'ScheduledMeetingHuddleError'
  }
}

function canJoinScheduledMeeting(input: {
  userId: string
  role: string
  createdById: string
  scheduleCreatedById?: string | null
  attendeeIds: string[]
}): boolean {
  if (input.role === 'OWNER') return true
  if (input.attendeeIds.includes(input.userId)) return true
  if (input.createdById === input.userId) return true
  if (input.role === 'HR' && input.scheduleCreatedById === input.userId) return true
  return false
}

function canJoinScheduledMeetingWindow(
  input: { startTime: Date; endTime: Date },
  now = new Date(),
): boolean {
  const earlyJoinMs = currentPolicy().meetingEarlyJoinMinutes * 60 * 1000
  return (
    now.getTime() >= input.startTime.getTime() - earlyJoinMs &&
    now.getTime() <= input.endTime.getTime()
  )
}

async function ensureScheduleConversationMember(args: {
  conversationId: string
  userId: string
  addedById: string
}): Promise<void> {
  await prisma.conversationMember.upsert({
    where: {
      conversationId_userId: {
        conversationId: args.conversationId,
        userId: args.userId,
      },
    },
    update: {},
    create: {
      conversationId: args.conversationId,
      userId: args.userId,
      addedById: args.addedById,
    },
  })
}

function uniqueUserIds(userIds: Array<string | null | undefined>): string[] {
  return [...new Set(userIds.filter((id): id is string => Boolean(id)))]
}

function displayName(user: { id: string; firstName: string; lastName: string }): string {
  return `${user.firstName} ${user.lastName}`.trim() || user.id
}

async function scheduledHuddleStarter(userId: string): Promise<{
  id: string
  name: string
  avatarUrl: string | null
}> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, firstName: true, lastName: true, avatarUrl: true },
  })
  if (!user) return { id: userId, name: userId, avatarUrl: null }
  return {
    id: user.id,
    name: displayName(user),
    avatarUrl: await signAvatarUrl(user.avatarUrl),
  }
}

async function ensureScheduleConversationMembers(args: {
  conversationId: string
  userIds: string[]
  addedById: string
}): Promise<void> {
  if (args.userIds.length === 0) return
  await prisma.conversationMember.createMany({
    data: args.userIds.map((userId) => ({
      conversationId: args.conversationId,
      userId,
      addedById: args.addedById,
    })),
    skipDuplicates: true,
  })
}

async function freshRingingRecipientIds(
  huddleId: string,
  recipientIds: string[],
): Promise<string[]> {
  if (recipientIds.length === 0) return []
  const existing = await prisma.huddleRecipient.findMany({
    where: { huddleId, userId: { in: recipientIds } },
    select: { userId: true },
  })
  const existingIds = new Set(existing.map((recipient: { userId: string }) => recipient.userId))
  return recipientIds.filter((userId) => !existingIds.has(userId))
}

export async function startScheduledMeetingHuddleRing(args: {
  meetingId: string
  now?: Date
}): Promise<{
  checked: boolean
  conversationId?: string
  huddleId?: string
  created: boolean
  ringed: number
}> {
  const now = args.now ?? new Date()
  const meeting = await prisma.meeting.findFirst({
    where: {
      id: args.meetingId,
      deletedAt: null,
      scheduleId: { not: null },
      scheduleOccurrenceKey: { not: null },
      startTime: { lte: now },
      endTime: { gte: now },
    },
    select: {
      id: true,
      title: true,
      huddleConversationId: true,
      createdById: true,
      createdBy: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
      attendees: { select: { userId: true }, where: { userId: { not: null } } },
      schedule: { select: { createdById: true, isActive: true, deletedAt: true } },
      huddleConversation: { select: { type: true, projectId: true, accountId: true } },
    },
  })

  if (!meeting?.huddleConversationId || !meeting.schedule?.isActive || meeting.schedule.deletedAt) {
    return { checked: false, created: false, ringed: 0 }
  }

  const recipientIds = uniqueUserIds([
    meeting.createdById,
    ...meeting.attendees.map((attendee: { userId: string | null }) => attendee.userId),
  ])

  await ensureScheduleConversationMembers({
    conversationId: meeting.huddleConversationId,
    userIds: recipientIds,
    addedById: meeting.schedule.createdById ?? meeting.createdById,
  })

  const result = await ensureScheduledHuddleCore({
    meetingId: meeting.id,
    huddleConversationId: meeting.huddleConversationId,
    startedById: meeting.createdById,
    conversation: {
      type: meeting.huddleConversation?.type ?? 'CHANNEL',
      projectId: meeting.huddleConversation?.projectId ?? null,
      accountId: meeting.huddleConversation?.accountId ?? null,
    },
    sideEffectFailureLogMessage: 'scheduled huddle started side-effects failed',
  })
  if (result.status === 'ended') {
    return { checked: true, created: false, ringed: 0 }
  }
  const { huddle, created } = result

  const freshRecipientIds = await freshRingingRecipientIds(huddle.id, recipientIds)
  const ringed =
    freshRecipientIds.length > 0
      ? await ringUserIds(getIO(), freshRecipientIds, {
          huddleId: huddle.id,
          conversationId: huddle.conversationId,
          callKind: 'audio',
          conversationName: meeting.title,
          projectId: null,
          meetingId: meeting.id,
          startedBy: {
            id: meeting.createdBy.id,
            name: displayName(meeting.createdBy),
            avatarUrl: await signAvatarUrl(meeting.createdBy.avatarUrl),
          },
        })
      : 0

  return {
    checked: true,
    conversationId: huddle.conversationId,
    huddleId: huddle.id,
    created,
    ringed,
  }
}

export async function ensureScheduledMeetingHuddle(args: {
  meetingId: string
  userId: string
  role: string
}): Promise<{ conversationId: string; huddleId: string }> {
  const meeting = await prisma.meeting.findFirst({
    where: { id: args.meetingId, deletedAt: null, scheduleId: { not: null } },
    select: {
      id: true,
      title: true,
      scheduleId: true,
      startTime: true,
      endTime: true,
      huddleConversationId: true,
      createdById: true,
      attendees: { select: { userId: true } },
      schedule: { select: { createdById: true, isActive: true, deletedAt: true } },
      huddleConversation: { select: { type: true, projectId: true, accountId: true } },
    },
  })
  if (
    !meeting?.scheduleId ||
    !meeting.huddleConversationId ||
    !meeting.schedule?.isActive ||
    meeting.schedule.deletedAt
  ) {
    throw new ScheduledMeetingHuddleError('NOT_FOUND', 'Scheduled meeting not found')
  }
  if (!canJoinScheduledMeetingWindow({ startTime: meeting.startTime, endTime: meeting.endTime })) {
    throw new ScheduledMeetingHuddleError('NOT_FOUND', 'Scheduled meeting not found')
  }

  const attendeeIds = meeting.attendees
    .map((attendee: { userId: string | null }) => attendee.userId)
    .filter(Boolean) as string[]
  if (
    !canJoinScheduledMeeting({
      userId: args.userId,
      role: args.role,
      createdById: meeting.createdById,
      scheduleCreatedById: meeting.schedule?.createdById,
      attendeeIds,
    })
  ) {
    throw new ScheduledMeetingHuddleError('FORBIDDEN', 'Not authorised for this meeting')
  }

  await ensureScheduleConversationMember({
    conversationId: meeting.huddleConversationId,
    userId: args.userId,
    addedById: meeting.schedule?.createdById ?? meeting.createdById,
  })

  const result = await ensureScheduledHuddleCore({
    meetingId: meeting.id,
    huddleConversationId: meeting.huddleConversationId,
    startedById: args.userId,
    conversation: {
      type: meeting.huddleConversation?.type ?? 'CHANNEL',
      projectId: meeting.huddleConversation?.projectId ?? null,
      accountId: meeting.huddleConversation?.accountId ?? null,
    },
    sideEffectFailureLogMessage: 'manual scheduled huddle side-effects failed',
  })
  if (result.status === 'ended') {
    throw new ScheduledMeetingHuddleError('HUDDLE_ENDED', 'Meeting huddle has ended')
  }
  const { huddle } = result

  const recipientIds = uniqueUserIds([
    meeting.createdById,
    meeting.schedule.createdById,
    ...attendeeIds,
  ]).filter((userId) => userId !== args.userId)

  await ensureScheduleConversationMembers({
    conversationId: meeting.huddleConversationId,
    userIds: recipientIds,
    addedById: meeting.schedule?.createdById ?? meeting.createdById,
  })

  const freshRecipientIds = await freshRingingRecipientIds(huddle.id, recipientIds)
  if (freshRecipientIds.length > 0) {
    await ringUserIds(getIO(), freshRecipientIds, {
      huddleId: huddle.id,
      conversationId: huddle.conversationId,
      callKind: 'audio',
      conversationName: meeting.title,
      projectId: null,
      meetingId: meeting.id,
      startedBy: await scheduledHuddleStarter(args.userId),
    }).catch((err) =>
      logger.warn({ err, huddleId: huddle.id }, 'manual scheduled huddle ring failed'),
    )
  }

  return { conversationId: huddle.conversationId, huddleId: huddle.id }
}
