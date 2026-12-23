import { prisma } from '../../shared/lib/prisma'
import { uploadFile } from '../../shared/lib/storage'
import {
  deleteStoredAvatar,
  INVALID_IMAGE_MESSAGE,
  isAllowedImage,
} from '../../shared/lib/avatar-upload'
import { signAvatarUrl, signUserAvatar } from '../../shared/lib/avatar'
import { badRequest, forbidden, notFound } from '../../shared/lib/http-error'
import type { UserActor } from './users.service'

const avatarSelect = { id: true, avatarUrl: true } as const

function assertCanEditAvatar(actor: UserActor, id: string) {
  if (actor.role !== 'OWNER' && actor.userId !== id) throw forbidden('Insufficient permissions')
}

export async function replaceAvatar(actor: UserActor, id: string, file: Express.Multer.File) {
  assertCanEditAvatar(actor, id)
  if (!isAllowedImage(file.buffer)) {
    throw badRequest('INVALID_FILE', INVALID_IMAGE_MESSAGE)
  }

  const previous = await prisma.user.findUnique({ where: { id }, select: { avatarUrl: true } })
  const { storageKey } = await uploadFile(file.buffer, file.originalname, file.mimetype, 'avatars')
  const user = await prisma.user.update({
    where: { id },
    data: { avatarUrl: storageKey },
    select: avatarSelect,
  })
  await deleteStoredAvatar(previous?.avatarUrl)
  return signUserAvatar(user)
}

export async function removeAvatar(actor: UserActor, id: string) {
  assertCanEditAvatar(actor, id)
  const previous = await prisma.user.findUnique({ where: { id }, select: { avatarUrl: true } })
  const user = await prisma.user.update({
    where: { id },
    data: { avatarUrl: null },
    select: avatarSelect,
  })
  await deleteStoredAvatar(previous?.avatarUrl)
  return user
}

export async function getAvatarUrl(id: string) {
  const user = await prisma.user.findUnique({ where: { id }, select: { avatarUrl: true } })
  const url = await signAvatarUrl(user?.avatarUrl)
  if (!url) throw notFound('No avatar set')
  return { url, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() }
}
