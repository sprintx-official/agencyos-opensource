import { createHash, randomBytes } from 'node:crypto'
import type {
  CallKind,
  CallDeclinedEvent,
  CallIncomingCancelledEvent,
  HuddleRecipientStatus,
  HuddleRecipientUpdateData,
  HuddleRecipientView,
} from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { signAvatarUrl } from '../../shared/lib/avatar'
import { getIO } from '../../shared/socket/index'
import { sendDataToRoom } from './calls.livekit-client'
import { notifyMissedCall } from './calls.missed-notify'

export async function resolveHuddleConversationName(
  conversation: { id: string; type: string; title: string | null; projectName: string | null },
  recipientId: string,
): Promise<string> {
  if (conversation.type === 'PROJECT_CHAT') return conversation.projectName ?? 'a project'
  if (conversation.title) return conversation.title
  if (conversation.type === 'DIRECT') {
    const others = await prisma.conversationMember.findMany({
      where: { conversationId: conversation.id, userId: { not: recipientId } },
      select: { user: { select: { firstName: true, lastName: true } } },
    })
    const names = others
      .map((o: { user: { firstName: string; lastName: string } }) =>
        `${o.user.firstName} ${o.user.lastName}`.trim(),
      )
      .filter(Boolean)
    if (names.length) return `your DM with ${names.join(', ')}`
  }
  return 'a conversation'
}

interface RingingRecipient {
  userId: string
  ringingReceipt: string
}

function hashRingingReceipt(receipt: string): string {
  return createHash('sha256').update(receipt).digest('hex')
}

export async function createRingingRecipients(
  huddleId: string,
  userIds: string[],
): Promise<RingingRecipient[]> {
  const targets = [...new Set(userIds)]
  if (targets.length === 0) return []

  const existing = (await prisma.huddleRecipient.findMany({
    where: { huddleId, userId: { in: targets } },
    select: { userId: true, status: true },
  })) as { userId: string; status: HuddleRecipientStatus }[]
  const settled: HuddleRecipientStatus[] = ['MISSED', 'DECLINED', 'BUSY']
  const skip = new Set(
    existing.filter((row) => !settled.includes(row.status)).map((row) => row.userId),
  )

  const candidates = targets
    .filter((userId) => !skip.has(userId))
    .map((userId) => ({ userId, ringingReceipt: randomBytes(32).toString('base64url') }))
  if (candidates.length === 0) return candidates

  const existingUserIds = new Set(existing.map((row) => row.userId))
  const toCreate = candidates.filter((r) => !existingUserIds.has(r.userId))
  const toReset = candidates.filter((r) => existingUserIds.has(r.userId))
  const confirmed: RingingRecipient[] = []

  // Redial reuses the ACTIVE huddle: reset the settled row. WHERE re-checks `status` so a concurrent reset loses cleanly.
  for (const recipient of toReset) {
    const result = await prisma.huddleRecipient.updateMany({
      where: { huddleId, userId: recipient.userId, status: { in: settled } },
      data: {
        status: 'CALLING',
        ringingReceiptHash: hashRingingReceipt(recipient.ringingReceipt),
        createdAt: new Date(),
      },
    })
    if (result.count === 1) confirmed.push(recipient)
  }

  if (toCreate.length > 0) {
    await prisma.huddleRecipient.createMany({
      data: toCreate.map((r) => ({
        huddleId,
        userId: r.userId,
        status: 'CALLING' as const,
        ringingReceiptHash: hashRingingReceipt(r.ringingReceipt),
      })),
      skipDuplicates: true,
    })
    // skipDuplicates drops rows a concurrent call inserted; re-read and only ring those whose stored hash matches ours.
    const stored = (await prisma.huddleRecipient.findMany({
      where: { huddleId, userId: { in: toCreate.map((r) => r.userId) } },
      select: { userId: true, ringingReceiptHash: true },
    })) as { userId: string; ringingReceiptHash: string }[]
    const hashByUserId = new Map(stored.map((row) => [row.userId, row.ringingReceiptHash]))
    for (const recipient of toCreate) {
      if (hashByUserId.get(recipient.userId) === hashRingingReceipt(recipient.ringingReceipt)) {
        confirmed.push(recipient)
      }
    }
  }

  return confirmed
}

async function broadcastRecipientStatus(
  huddleId: string,
  userId: string,
  status: HuddleRecipientStatus,
): Promise<void> {
  const huddle = await prisma.huddle.findUnique({
    where: { id: huddleId },
    select: { livekitRoom: true, conversationId: true },
  })
  if (!huddle?.livekitRoom) return
  const data: HuddleRecipientUpdateData = { type: 'recipient:update', huddleId, userId, status }
  try {
    getIO().to(`conversation:${huddle.conversationId}`).emit('call:recipient:update', data)
  } catch (err) {
    logger.warn({ err, huddleId, userId }, 'recipient socket broadcast failed')
  }
  await sendDataToRoom(huddle.livekitRoom, data).catch((err) =>
    logger.warn({ err, huddleId, userId }, 'broadcastRecipientStatus failed'),
  )
}

export async function markRecipientJoined(huddleId: string, userId: string): Promise<void> {
  const result = await prisma.huddleRecipient.updateMany({
    where: { huddleId, userId, status: { in: ['CALLING', 'RINGING', 'ANSWERING'] } },
    data: { status: 'JOINED' },
  })
  if (result.count > 0) await broadcastRecipientStatus(huddleId, userId, 'JOINED')
}

export async function markRecipientRemoved(huddleId: string, userId: string): Promise<void> {
  await prisma.huddleRecipient.upsert({
    where: { huddleId_userId: { huddleId, userId } },
    update: { status: 'REMOVED' },
    create: { huddleId, userId, status: 'REMOVED' },
  })
  await broadcastRecipientStatus(huddleId, userId, 'REMOVED')
}

interface RecipientRow {
  userId: string
  status: HuddleRecipientStatus
  user: { firstName: string; lastName: string; avatarUrl: string | null }
}

export async function getHuddleRecipients(huddleId: string): Promise<HuddleRecipientView[]> {
  const recipients = (await prisma.huddleRecipient.findMany({
    where: { huddleId },
    select: {
      userId: true,
      status: true,
      user: { select: { firstName: true, lastName: true, avatarUrl: true } },
    },
  })) as RecipientRow[]
  return Promise.all(
    recipients.map(async (r: RecipientRow) => ({
      userId: r.userId,
      name: `${r.user.firstName} ${r.user.lastName}`.trim() || r.userId,
      avatarUrl: await signAvatarUrl(r.user.avatarUrl),
      status: r.status,
    })),
  )
}

const RING_TIMEOUT_MS = 45_000
const ANSWER_TIMEOUT_MS = 45_000

export async function markStaleRingingMissed(): Promise<void> {
  const cutoff = new Date(Date.now() - RING_TIMEOUT_MS)
  const answerCutoff = new Date(Date.now() - ANSWER_TIMEOUT_MS)
  const stale = await prisma.huddleRecipient.findMany({
    where: {
      huddle: { status: 'ACTIVE' },
      OR: [
        { status: { in: ['CALLING', 'RINGING'] }, createdAt: { lt: cutoff } },
        // ANSWERING has no other timeout; a failed LiveKit connect never reaches JOINED.
        { status: 'ANSWERING', updatedAt: { lt: answerCutoff } },
      ],
    },
    select: { huddleId: true, userId: true },
    take: 200,
  })
  if (stale.length === 0) return
  for (const r of stale) {
    const updated = await prisma.huddleRecipient.updateMany({
      where: {
        huddleId: r.huddleId,
        userId: r.userId,
        status: { in: ['CALLING', 'RINGING', 'ANSWERING'] },
      },
      data: { status: 'MISSED' },
    })
    if (updated.count > 0) {
      void notifyMissedCall(r.huddleId, [r.userId])
      try {
        getIO().to(`user:${r.userId}`).emit('call:incoming:cancelled', { huddleId: r.huddleId })
      } catch (err) {
        logger.warn(
          { err, huddleId: r.huddleId, userId: r.userId },
          'markStaleRingingMissed emit failed',
        )
      }
      await broadcastRecipientStatus(r.huddleId, r.userId, 'MISSED')
    }
  }
}

export async function declineHuddle(args: { huddleId: string; userId: string }): Promise<void> {
  const huddle = await prisma.huddle.findUnique({
    where: { id: args.huddleId },
    select: { id: true, startedById: true, status: true, conversation: { select: { type: true } } },
  })
  if (!huddle) return

  const declined = await prisma.huddleRecipient.updateMany({
    where: {
      huddleId: args.huddleId,
      userId: args.userId,
      status: { in: ['CALLING', 'RINGING'] },
    },
    data: { status: 'DECLINED' },
  })
  if (declined.count === 0) return

  await broadcastRecipientStatus(args.huddleId, args.userId, 'DECLINED')

  const io = getIO()
  const cancelled: CallIncomingCancelledEvent = { huddleId: args.huddleId }
  io.to(`user:${args.userId}`).emit('call:incoming:cancelled', cancelled)

  if (huddle.startedById !== args.userId && huddle.conversation.type === 'DIRECT') {
    const user = await prisma.user.findUnique({
      where: { id: args.userId },
      select: { firstName: true, lastName: true },
    })
    const userName = user ? `${user.firstName} ${user.lastName}`.trim() || args.userId : args.userId
    const declined: CallDeclinedEvent = { huddleId: args.huddleId, userId: args.userId, userName }
    io.to(`user:${huddle.startedById}`).emit('call:declined', declined)
  }

  logger.info({ huddleId: args.huddleId, userId: args.userId }, 'huddle declined')
}

interface IncomingHuddle {
  huddleId: string
  callKind: CallKind
  conversationId: string
  conversationName: string
  projectId: string | null
  meetingId?: string | null
  startedBy: { id: string; name: string; avatarUrl: string | null }
}

interface IncomingHuddleRow {
  id: string
  callKind: 'AUDIO' | 'VIDEO'
  meetingId: string | null
  conversationId: string
  conversation: {
    title: string | null
    projectId: string | null
    type: string
    project: { name: string } | null
  }
  startedBy: { id: string; firstName: string; lastName: string; avatarUrl: string | null }
}

export async function getIncomingHuddles(userId: string): Promise<IncomingHuddle[]> {
  const huddles = (await prisma.huddle.findMany({
    where: {
      status: 'ACTIVE',
      recipients: { some: { userId, status: { in: ['CALLING', 'RINGING'] } } },
      conversation: { deletedAt: null },
    },
    select: {
      id: true,
      callKind: true,
      meetingId: true,
      conversationId: true,
      conversation: {
        select: { title: true, projectId: true, type: true, project: { select: { name: true } } },
      },
      startedBy: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
    },
  })) as IncomingHuddleRow[]

  return Promise.all(
    huddles.map(async (h: IncomingHuddleRow) => {
      const conversationName = await resolveHuddleConversationName(
        {
          id: h.conversationId,
          type: h.conversation.type,
          title: h.conversation.title,
          projectName: h.conversation.project?.name ?? null,
        },
        userId,
      )
      const name = `${h.startedBy.firstName} ${h.startedBy.lastName}`.trim() || h.startedBy.id
      return {
        huddleId: h.id,
        callKind: h.callKind === 'VIDEO' ? 'video' : 'audio',
        conversationId: h.conversationId,
        conversationName,
        projectId: h.conversation.projectId,
        meetingId: h.meetingId,
        startedBy: {
          id: h.startedBy.id,
          name,
          avatarUrl: await signAvatarUrl(h.startedBy.avatarUrl),
        },
      }
    }),
  )
}
