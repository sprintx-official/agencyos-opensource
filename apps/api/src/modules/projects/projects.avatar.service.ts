import { isBdEquivalent } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { uploadFile } from '../../shared/lib/storage'
import { signAvatarUrl } from '../../shared/lib/avatar'
import { badRequest, forbidden, notFound } from '../../shared/lib/http-error'
import {
  deleteStoredAvatar,
  INVALID_IMAGE_MESSAGE,
  isAllowedImage,
  notifyConversationChanged,
} from '../../shared/lib/avatar-upload'
import { findProjectForUpdate } from './projects.service'

type PhotoActor = { userId: string; role: string }

const canEditByRole = (role: string) => role === 'OWNER' || isBdEquivalent(role)

export async function canChangeProjectPhoto(
  projectId: string,
  userId: string,
  role: string,
): Promise<boolean> {
  if (!canEditByRole(role)) return false
  return !!(await findProjectForUpdate(projectId, userId, role))
}

export async function withPhotoAccess<T extends { id: string }>(
  project: T,
  userId: string,
  role: string,
): Promise<T & { canChangePhoto: boolean }> {
  return { ...project, canChangePhoto: await canChangeProjectPhoto(project.id, userId, role) }
}

async function loadEditableProject(actor: PhotoActor, projectId: string) {
  if (!canEditByRole(actor.role)) throw forbidden('Insufficient permissions')
  const project = await findProjectForUpdate(projectId, actor.userId, actor.role)
  if (!project) throw notFound('Project not found')
  return project
}

async function saveProjectAvatar(projectId: string, avatarUrl: string | null) {
  const updated = await prisma.project.update({
    where: { id: projectId },
    data: { avatarUrl },
    select: { id: true, avatarUrl: true },
  })
  const chat = await prisma.conversation.findFirst({
    where: { projectId, type: 'PROJECT_CHAT', deletedAt: null },
    select: { id: true, type: true, projectId: true, accountId: true, deletedAt: true },
  })
  if (chat) notifyConversationChanged(chat)
  return updated
}

export async function replaceProjectAvatar(
  actor: PhotoActor,
  projectId: string,
  file: Express.Multer.File,
) {
  const project = await loadEditableProject(actor, projectId)
  if (!isAllowedImage(file.buffer)) throw badRequest('INVALID_FILE', INVALID_IMAGE_MESSAGE)

  const { storageKey } = await uploadFile(file.buffer, file.originalname, file.mimetype, 'avatars')
  const updated = await saveProjectAvatar(projectId, storageKey)
  await deleteStoredAvatar(project.avatarUrl)
  return { id: updated.id, avatarUrl: await signAvatarUrl(updated.avatarUrl) }
}

export async function removeProjectAvatar(actor: PhotoActor, projectId: string) {
  const project = await loadEditableProject(actor, projectId)
  const updated = await saveProjectAvatar(projectId, null)
  await deleteStoredAvatar(project.avatarUrl)
  return { id: updated.id, avatarUrl: null }
}
