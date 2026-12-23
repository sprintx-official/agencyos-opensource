import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { signAllAvatars } from '../../shared/lib/avatar'
import { listRoomUserIds } from '../../shared/lib/room-presence'
import { getIO } from '../../shared/socket'
import { room } from '../../shared/socket/conversation-message-shared'
import type { CreateChannelInput, RenameChannelInput } from './channels.schema'

async function getChannelMembers(channelId: string) {
  const members = await prisma.conversationMember.findMany({
    where: { conversationId: channelId },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          status: true,
          avatarUrl: true,
          role: true,
          email: true,
          designation: true,
        },
      },
    },
  })
  return signAllAvatars(members)
}

export async function getChannelMembersWithPresence(channelId: string) {
  const [members, online] = await Promise.all([
    getChannelMembers(channelId),
    listRoomUserIds(`conversation:${channelId}`),
  ])
  return members.map((m: { userId: string }) => ({ ...m, isOnline: online.has(m.userId) }))
}

export async function createChannel(creatorId: string, input: CreateChannelInput) {
  const memberIds = Array.from(new Set([creatorId, ...input.memberIds]))

  return prisma.conversation.create({
    data: {
      type: 'CHANNEL',
      title: input.name,
      createdById: creatorId,
      members: {
        create: memberIds.map((userId) => ({
          userId,
          addedById: creatorId,
        })),
      },
    },
    include: {
      members: {
        include: {
          user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
        },
      },
      createdBy: { select: { id: true, firstName: true, lastName: true } },
    },
  })
}

function channelNotFound(): Error & { status?: number } {
  const err = new Error('Channel not found') as Error & { status?: number }
  err.status = 404
  return err
}

export async function renameChannel(channelId: string, input: RenameChannelInput) {
  const result = await prisma.conversation.updateMany({
    where: { id: channelId, type: 'CHANNEL', deletedAt: null },
    data: { title: input.name },
  })
  if (result.count === 0) throw channelNotFound()
}

export async function archiveChannel(channelId: string) {
  const result = await prisma.conversation.updateMany({
    where: { id: channelId, type: 'CHANNEL', deletedAt: null },
    data: { deletedAt: new Date() },
  })
  if (result.count === 0) throw channelNotFound()
}

export async function addMembers(channelId: string, addedById: string, userIds: string[]) {
  const channel = await prisma.conversation.findFirst({
    where: { id: channelId, type: 'CHANNEL', deletedAt: null },
  })
  if (!channel) throw channelNotFound()

  const existing = await prisma.conversationMember.findMany({
    where: { conversationId: channelId, userId: { in: userIds } },
    select: { userId: true },
  })
  const existingIds = new Set(existing.map((m: { userId: string }) => m.userId))
  const eligible = await prisma.user.findMany({
    where: { id: { in: userIds }, role: { not: 'CLIENT' }, deletedAt: null },
    select: { id: true },
  })
  const eligibleIds = new Set(eligible.map((u: { id: string }) => u.id))
  const toAdd = userIds.filter((id) => eligibleIds.has(id) && !existingIds.has(id))

  if (toAdd.length === 0) return { added: 0 }

  await prisma.conversationMember.createMany({
    data: toAdd.map((userId) => ({
      conversationId: channelId,
      userId,
      addedById,
    })),
  })
  return { added: toAdd.length }
}

export async function removeMember(channelId: string, userId: string) {
  const channel = await prisma.conversation.findFirst({
    where: { id: channelId, type: 'CHANNEL', deletedAt: null },
  })
  if (!channel) throw channelNotFound()

  await prisma.conversationMember.deleteMany({
    where: { conversationId: channelId, userId },
  })

  try {
    const io = getIO()
    const sockets = await io.in(`user:${userId}`).fetchSockets()
    await Promise.all(sockets.map((s) => s.leave(room(channelId))))
  } catch (err) {
    logger.error(
      { err, channelId, userId },
      'force-leave channel room failed — socket may be stale',
    )
  }
}

export async function getChannel(channelId: string) {
  const channel = await prisma.conversation.findFirst({
    where: { id: channelId, type: 'CHANNEL', deletedAt: null },
    include: {
      members: {
        include: {
          user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
        },
      },
      createdBy: { select: { id: true, firstName: true, lastName: true } },
    },
  })
  if (!channel) return null
  const flat = {
    ...channel,
    members: channel.members.map(
      (m: {
        user: { id: string; firstName: string; lastName: string; avatarUrl: string | null }
      }) => m.user,
    ),
  }
  return signAllAvatars(flat)
}
