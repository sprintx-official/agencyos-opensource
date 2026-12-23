import { randomUUID } from 'node:crypto'
import type { CallKind } from '@agencyos/types'
import type { ConversationType } from '@prisma/client'
import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { signAllAvatars, signAvatarUrl } from '../../shared/lib/avatar'
import { getIO } from '../../shared/socket/index'
import { ringConversationMembers } from '../../shared/socket/call-broadcast'
import { mintAccessToken, getLivekitUrl } from './calls.livekit-client'
import { ensureHuddleStartedMessage } from './calls.huddle-state'
import { toSeqNumber } from '../../shared/socket/conversation-message-create'
import { safeEmit } from './calls.socket-emit'
import { assertHuddleConversationAccess } from './calls.access'
import { reRingOnRedial } from './calls.redial.service'
import { resolveRecordingSnapshot, type HuddleRecordingSnapshot } from './calls.recording-snapshot'

export class CallsAuthError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CallsAuthError'
  }
}

export class CallsNotFoundError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CallsNotFoundError'
  }
}

interface JoinOrStartInput {
  userId: string
  role: string
  conversationId: string
  huddleId?: string
  kind?: CallKind
}

interface HuddleShape {
  id: string
  conversationId: string
  livekitRoom: string
  status: 'ACTIVE' | 'ENDED'
  startedById: string
  startedAt: Date
  callKind?: 'AUDIO' | 'VIDEO'
  meetingId?: string | null
  recordingEgressId?: string | null
  meetingRecordingStorageKey?: string | null
  meetingCreatedById?: string | null
}

const HUDDLE_MEETING_INCLUDE = {
  meeting: { select: { recordingStorageKey: true, createdById: true } },
} satisfies Prisma.HuddleInclude

type HuddleWithMeeting = Prisma.HuddleGetPayload<{ include: typeof HUDDLE_MEETING_INCLUDE }>

function toHuddleShape(row: HuddleWithMeeting): HuddleShape {
  const { meeting, ...rest } = row
  return {
    ...rest,
    meetingRecordingStorageKey: meeting?.recordingStorageKey ?? null,
    meetingCreatedById: meeting?.createdById ?? null,
  }
}

interface JoinOrStartResult {
  huddle: Omit<HuddleShape, 'callKind'> & { callKind: CallKind; meetingId?: string | null }
  token: string
  livekitUrl: string
  isNew: boolean
  recording: HuddleRecordingSnapshot
}

function toCallKind(callKind: HuddleShape['callKind']): CallKind {
  return callKind === 'VIDEO' ? 'video' : 'audio'
}

function assertTeamCallAccess(role: string): void {
  if (role === 'CLIENT') throw new CallsAuthError('Calls are available to team members only')
}

export function shouldRingHuddleConversation(type: ConversationType): boolean {
  return type === 'DIRECT'
}

export async function isRemovedFromHuddle(huddleId: string, userId: string): Promise<boolean> {
  const recipient = await prisma.huddleRecipient.findUnique({
    where: { huddleId_userId: { huddleId, userId } },
    select: { status: true },
  })
  return recipient?.status === 'REMOVED'
}

export async function joinOrStartHuddle(input: JoinOrStartInput): Promise<JoinOrStartResult> {
  assertTeamCallAccess(input.role)

  await assertHuddleConversationAccess(input.userId, input.role, input.conversationId)

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: input.userId },
    select: { id: true, firstName: true, lastName: true, avatarUrl: true, role: true },
  })

  const displayName = `${user.firstName} ${user.lastName}`.trim() || user.id

  const existing = await prisma.huddle.findFirst({
    where: { conversationId: input.conversationId, status: 'ACTIVE' },
    include: HUDDLE_MEETING_INCLUDE,
  })

  let huddle: HuddleShape
  let isNew = false

  if (input.huddleId) {
    const targeted = await prisma.huddle.findUnique({
      where: { id: input.huddleId },
      include: HUDDLE_MEETING_INCLUDE,
    })
    if (
      !targeted ||
      targeted.conversationId !== input.conversationId ||
      targeted.status !== 'ACTIVE'
    ) {
      throw new CallsNotFoundError('Huddle has ended')
    }
    huddle = toHuddleShape(targeted)
  } else if (existing) {
    huddle = toHuddleShape(existing)
  } else {
    try {
      const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await tx.$executeRawUnsafe(
          `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`,
          `huddle:${input.conversationId}`,
        )
        const again = await tx.huddle.findFirst({
          where: { conversationId: input.conversationId, status: 'ACTIVE' },
          include: HUDDLE_MEETING_INCLUDE,
        })
        if (again) return { huddle: again, isNew: false }

        const conversation = await tx.conversation.findUniqueOrThrow({
          where: { id: input.conversationId },
          select: {
            recordHuddlesByDefault: true,
            title: true,
            projectId: true,
            accountId: true,
          },
        })

        const startedAt = new Date()
        const meeting = await tx.meeting.create({
          data: {
            title: conversation.title ? `Huddle — ${conversation.title}` : 'Huddle',
            startTime: startedAt,
            endTime: startedAt,
            actualStartTime: startedAt,
            platform: 'OTHER',
            meetingType: 'HUDDLE',
            projectId: conversation.projectId,
            accountId: conversation.accountId,
            huddleConversationId: input.conversationId,
            createdById: input.userId,
          },
        })
        const huddleId = randomUUID()
        const created = await tx.huddle.create({
          data: {
            id: huddleId,
            conversationId: input.conversationId,
            startedById: input.userId,
            livekitRoom: huddleId,
            callKind: input.kind === 'video' ? 'VIDEO' : 'AUDIO',
            autoRecord: conversation.recordHuddlesByDefault,
            meetingId: meeting.id,
          },
          include: HUDDLE_MEETING_INCLUDE,
        })
        return { huddle: created, isNew: true }
      })
      huddle = toHuddleShape(result.huddle)
      isNew = result.isNew
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        const raceWinner = await prisma.huddle.findFirstOrThrow({
          where: { conversationId: input.conversationId, status: 'ACTIVE' },
          include: HUDDLE_MEETING_INCLUDE,
        })
        huddle = toHuddleShape(raceWinner)
      } else {
        throw err
      }
    }
  }

  if (await isRemovedFromHuddle(huddle.id, user.id)) {
    throw new CallsAuthError('You were removed from this huddle')
  }

  const token = await mintAccessToken({
    userId: user.id,
    displayName,
    roomName: huddle.livekitRoom,
    isAdmin: user.role === 'OWNER',
    isHuddleStarter: huddle.startedById === user.id,
    avatarUrl: user.avatarUrl,
  })

  if (isNew) {
    void emitHuddleStartedSideEffects({ huddle, user, displayName, startedById: input.userId })
  }
  reRingOnRedial(huddle, isNew, input.huddleId, input.userId)

  return {
    huddle: {
      id: huddle.id,
      conversationId: huddle.conversationId,
      livekitRoom: huddle.livekitRoom,
      status: huddle.status,
      startedById: huddle.startedById,
      startedAt: huddle.startedAt,
      callKind: toCallKind(huddle.callKind),
      meetingId: huddle.meetingId,
    },
    token,
    livekitUrl: getLivekitUrl(),
    isNew,
    recording: await resolveRecordingSnapshot(huddle),
  }
}

interface SideEffectInput {
  huddle: HuddleShape
  user: { id: string; avatarUrl: string | null }
  displayName: string
  startedById: string
}

async function emitHuddleStartedSideEffects(input: SideEffectInput): Promise<void> {
  const { huddle, user, displayName } = input
  try {
    logger.info({ huddleId: huddle.id, conversationId: huddle.conversationId }, 'huddle started')

    const conversation = await prisma.conversation.findUniqueOrThrow({
      where: { id: huddle.conversationId },
      select: {
        id: true,
        title: true,
        projectId: true,
        accountId: true,
        type: true,
        deletedAt: true,
        project: { select: { name: true } },
      },
    })

    await emitHuddleStartedMessage({
      huddle,
      conversation: {
        type: conversation.type,
        projectId: conversation.projectId,
        accountId: conversation.accountId,
      },
      startedById: input.startedById,
      callKind: toCallKind(huddle.callKind),
    })

    safeEmit(
      huddle.conversationId,
      'call:started',
      { huddle },
      { huddleId: huddle.id },
      'call:started emit failed',
    )

    if (shouldRingHuddleConversation(conversation.type)) {
      await ringConversationMembers(
        getIO(),
        {
          id: conversation.id,
          type: conversation.type,
          projectId: conversation.projectId,
          accountId: conversation.accountId,
          deletedAt: conversation.deletedAt,
        },
        { title: conversation.title, projectName: conversation.project?.name ?? null },
        {
          huddleId: huddle.id,
          conversationId: huddle.conversationId,
          callKind: toCallKind(huddle.callKind),
          projectId: conversation.projectId,
          startedBy: {
            id: user.id,
            name: displayName,
            avatarUrl: await signAvatarUrl(user.avatarUrl),
          },
        },
        input.startedById,
      )
    }
    await prisma.huddle.update({
      where: { id: huddle.id },
      data: { startSideEffectsAttemptedAt: new Date() },
    })
  } catch (err) {
    logger.error({ err, huddleId: huddle.id }, 'huddle started side-effects failed')
  }
}

export async function emitHuddleStartedMessage(input: {
  huddle: Pick<HuddleShape, 'id' | 'conversationId' | 'startedAt'>
  conversation: { type: string; projectId: string | null; accountId: string | null }
  startedById: string
  callKind?: CallKind
}): Promise<boolean> {
  try {
    const result = await ensureHuddleStartedMessage({
      huddleId: input.huddle.id,
      conversationId: input.huddle.conversationId,
      startedById: input.startedById,
      platform: input.conversation.type === 'DIRECT' ? 'DIRECT' : 'INTERNAL',
      projectId: input.conversation.projectId,
      accountId: input.conversation.accountId,
      sentAt: input.huddle.startedAt,
      ...(input.callKind ? { metadata: { callKind: input.callKind } } : {}),
    })

    if (!result.created) return false

    const message = await signAllAvatars(result.message)
    getIO()
      .to(`conversation:${input.huddle.conversationId}`)
      .emit('chat:message', {
        ...message,
        references: [],
        serverSeq: toSeqNumber(result.message.serverSeq),
        updatedSeq: toSeqNumber(result.message.updatedSeq),
      })
    return true
  } catch (msgErr) {
    logger.error({ msgErr, huddleId: input.huddle.id }, 'huddle_started message create failed')
    return false
  }
}

export async function refreshHuddleToken(args: {
  userId: string
  role: string
  huddleId: string
}): Promise<{
  token: string
  livekitUrl: string
  callKind: CallKind
  recording: HuddleRecordingSnapshot
}> {
  assertTeamCallAccess(args.role)

  const huddleRow = await prisma.huddle.findUnique({
    where: { id: args.huddleId },
    include: HUDDLE_MEETING_INCLUDE,
  })
  if (!huddleRow) throw new CallsAuthError('Not authorised for this conversation')
  const huddle = toHuddleShape(huddleRow)

  await assertHuddleConversationAccess(args.userId, args.role, huddle.conversationId)

  if (huddle.status !== 'ACTIVE') throw new CallsNotFoundError('Huddle has ended')
  if (await isRemovedFromHuddle(huddle.id, args.userId)) {
    throw new CallsAuthError('You were removed from this huddle')
  }

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: args.userId },
    select: { id: true, firstName: true, lastName: true, avatarUrl: true, role: true },
  })

  const displayName = `${user.firstName} ${user.lastName}`.trim() || user.id
  const token = await mintAccessToken({
    userId: user.id,
    displayName,
    roomName: huddle.livekitRoom,
    isAdmin: user.role === 'OWNER',
    isHuddleStarter: huddle.startedById === user.id,
    avatarUrl: user.avatarUrl,
  })

  return {
    token,
    livekitUrl: getLivekitUrl(),
    callKind: toCallKind(huddle.callKind),
    recording: await resolveRecordingSnapshot(huddle),
  }
}

export { openHuddleSession, closeHuddleSession } from './calls.session.service'
export { endHuddle } from './calls.end-huddle.service'
