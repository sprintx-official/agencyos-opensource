import { prisma } from '../../shared/lib/prisma'
import { uploadFile } from '../../shared/lib/storage'
import { signAvatarUrl } from '../../shared/lib/avatar'
import { badRequest, notFound } from '../../shared/lib/http-error'
import {
  deleteStoredAvatar,
  INVALID_IMAGE_MESSAGE,
  isAllowedImage,
  notifyConversationChanged,
} from '../../shared/lib/avatar-upload'

async function loadChannel(channelId: string) {
  const channel = await prisma.conversation.findFirst({
    where: { id: channelId, type: 'CHANNEL', deletedAt: null },
    select: {
      id: true,
      type: true,
      projectId: true,
      accountId: true,
      deletedAt: true,
      avatarUrl: true,
    },
  })
  if (!channel) throw notFound('Channel not found')
  return channel
}

async function saveChannelAvatar(
  channel: Awaited<ReturnType<typeof loadChannel>>,
  avatarUrl: string | null,
) {
  await prisma.$executeRaw`UPDATE "conversations" SET "avatarUrl" = ${avatarUrl} WHERE "id" = ${channel.id}`
  await deleteStoredAvatar(channel.avatarUrl)
  const { id, type, projectId, accountId, deletedAt } = channel
  notifyConversationChanged({ id, type, projectId, accountId, deletedAt })
}

export async function replaceChannelAvatar(channelId: string, file: Express.Multer.File) {
  if (!isAllowedImage(file.buffer)) throw badRequest('INVALID_FILE', INVALID_IMAGE_MESSAGE)
  const channel = await loadChannel(channelId)
  const { storageKey } = await uploadFile(file.buffer, file.originalname, file.mimetype, 'avatars')
  await saveChannelAvatar(channel, storageKey)
  return { id: channel.id, avatarUrl: await signAvatarUrl(storageKey) }
}

export async function removeChannelAvatar(channelId: string) {
  const channel = await loadChannel(channelId)
  await saveChannelAvatar(channel, null)
  return { id: channel.id, avatarUrl: null }
}
