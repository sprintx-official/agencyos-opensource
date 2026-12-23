import bcrypt from 'bcrypt'
import crypto from 'crypto'
import { prisma } from '../../shared/lib/prisma'

export async function shareFile(fileId: string, users: { userId: string }[]) {
  const ops = users.map((u) =>
    prisma.fileShare.upsert({
      where: { fileId_userId: { fileId, userId: u.userId } },
      update: {},
      create: { fileId, userId: u.userId },
    }),
  )
  await prisma.$transaction(ops)
}

export async function removeFileShare(fileId: string, userId: string) {
  await prisma.fileShare.delete({
    where: { fileId_userId: { fileId, userId } },
  })
}

export async function enableFilePublicLink(fileId: string, password?: string) {
  const existing = await prisma.attachment.findUnique({
    where: { id: fileId },
    select: { publicSlug: true },
  })

  const data: { isPublic: boolean; publicSlug: string; publicPasswordHash: string | null } = {
    isPublic: true,
    publicSlug: existing?.publicSlug || crypto.randomBytes(8).toString('hex'),
    publicPasswordHash: null,
  }
  if (password) data.publicPasswordHash = await bcrypt.hash(password, 12)

  const file = await prisma.attachment.update({ where: { id: fileId }, data })
  return { slug: file.publicSlug! }
}

export async function disableFilePublicLink(fileId: string) {
  await prisma.attachment.update({
    where: { id: fileId },
    data: { isPublic: false, publicSlug: null, publicPasswordHash: null },
  })
}

type PublicFileResult =
  | { error: 'NOT_FOUND' }
  | { error: 'PASSWORD_REQUIRED' }
  | { error: 'INVALID_PASSWORD' }
  | {
      data: {
        id: string
        fileName: string
        fileSize: number
        mimeType: string
        fileType: string
        createdAt: Date
        storageKey: string
      }
    }

export async function getPublicFile(slug: string, password?: string): Promise<PublicFileResult> {
  const file = await prisma.attachment.findFirst({
    where: { publicSlug: slug, isPublic: true, deletedAt: null },
    select: {
      id: true,
      fileName: true,
      fileSize: true,
      mimeType: true,
      fileType: true,
      createdAt: true,
      storageKey: true,
      publicPasswordHash: true,
    },
  })
  if (!file) return { error: 'NOT_FOUND' }

  if (file.publicPasswordHash) {
    if (!password) return { error: 'PASSWORD_REQUIRED' }
    const valid = await bcrypt.compare(password, file.publicPasswordHash)
    if (!valid) return { error: 'INVALID_PASSWORD' }
  }

  const { publicPasswordHash: _ignored, ...rest } = file
  return { data: rest }
}
