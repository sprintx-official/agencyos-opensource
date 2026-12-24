import { mayOpenAttachment } from '../../shared/access/attachment-modules'
import type { Prisma } from '@prisma/client'
import { isBdEquivalent } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { checkProjectAccess } from '../../shared/access/project-access'
import { forbidden, notFound } from '../../shared/lib/http-error'
import { canAccessDoc } from '../docs/docs.access.service'

export const fileIncludes = {
  uploadedBy: { select: USER_PUBLIC_SELECT },
  project: { select: { id: true, name: true } },
  account: { select: { id: true, name: true } },
  shares: { include: { user: { select: USER_PUBLIC_SELECT } } },
  extraction: true,
  _count: { select: { archiveChildren: { where: { deletedAt: null } } } },
}

export async function canAccessFile(
  userId: string,
  fileId: string,
  role: string,
  clientProjectIds?: readonly string[],
): Promise<{ allowed: boolean }> {
  // A custom role opens an attachment only through a module it has.
  if (!(await mayOpenAttachment(userId, fileId))) return { allowed: false }
  if (role === 'OWNER' || isBdEquivalent(role)) return { allowed: true }

  const file = await prisma.attachment.findFirst({
    where: { id: fileId, deletedAt: null },
    select: {
      uploadedById: true,
      projectId: true,
      docId: true,
      opportunityId: true,
      project: { select: { members: { where: { userId }, select: { userId: true } } } },
      message: { select: { conversationId: true } },
      opportunity: { select: { assignedToId: true, deletedAt: true } },
    },
  })
  if (!file) return { allowed: false }

  if (role === 'CLIENT') {
    if (!clientProjectIds || !file.projectId) return { allowed: false }
    return { allowed: clientProjectIds.includes(file.projectId) }
  }

  if (file.uploadedById === userId) return { allowed: true }
  if (file.project && file.project.members.length > 0) return { allowed: true }
  if (file.opportunity?.deletedAt === null && file.opportunity.assignedToId === userId) {
    return { allowed: true }
  }

  if (file.message?.conversationId) {
    const access = await checkConversationAccess(userId, role, file.message.conversationId, 'read')
    if (access.ok) return { allowed: true }
  }

  const share = await prisma.fileShare.findUnique({
    where: { fileId_userId: { fileId, userId } },
  })
  if (share) return { allowed: true }

  if (file.docId) {
    const docAccess = await canAccessDoc(userId, file.docId, role)
    if (docAccess.allowed) return { allowed: true }
  }

  return { allowed: false }
}

export function buildFileListWhere(
  userId: string,
  role: string,
  clientProjectIds?: readonly string[],
) {
  if (role === 'OWNER' || isBdEquivalent(role)) return {}
  if (role === 'CLIENT') {
    return { projectId: { in: [...(clientProjectIds ?? [])] } }
  }
  return {
    OR: [
      { uploadedById: userId },
      { project: { members: { some: { userId } } } },
      { shares: { some: { userId } } },
    ],
  }
}

export async function canManageFile(
  userId: string,
  fileId: string,
  role: string,
): Promise<boolean> {
  if (role === 'OWNER') return true
  const file = await prisma.attachment.findFirst({
    where: { id: fileId, deletedAt: null },
    select: { uploadedById: true },
  })
  if (!file) return false
  return file.uploadedById === userId
}

export async function listFileChildren(parentAttachmentId: string) {
  return prisma.attachment.findMany({
    where: { parentAttachmentId, deletedAt: null },
    orderBy: { fileName: 'asc' },
    include: fileIncludes,
  })
}

export async function listProjectAttachmentsForPicker(params: {
  userId: string
  userRole: string
  projectId?: string
  search?: string
  take?: number
  clientProjectIds?: readonly string[]
}) {
  const { userId, userRole, projectId, search, take = 50, clientProjectIds } = params

  const where: Prisma.AttachmentWhereInput = {
    deletedAt: null,
    parentAttachmentId: null,
    ...(projectId ? { projectId } : {}),
    ...(search ? { fileName: { contains: search, mode: 'insensitive' as const } } : {}),
  }

  if (userRole === 'CLIENT') {
    const scopedIds = [...(clientProjectIds ?? [])]
    if (projectId) {
      if (!scopedIds.includes(projectId)) {
        where.projectId = { in: [] }
      }
    } else {
      where.projectId = { in: scopedIds }
    }
  } else if (userRole !== 'OWNER' && !projectId) {
    const memberships = await prisma.projectMember.findMany({
      where: { userId },
      select: { projectId: true },
    })
    const memberProjectIds = memberships.map((m: { projectId: string }) => m.projectId)
    const shares = await prisma.fileShare.findMany({
      where: { userId },
      select: { fileId: true },
    })
    where.OR = [
      { projectId: { in: memberProjectIds } },
      { id: { in: shares.map((s: { fileId: string }) => s.fileId) } },
      { uploadedById: userId },
    ]
  }

  return prisma.attachment.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take,
    select: {
      id: true,
      fileName: true,
      fileSize: true,
      mimeType: true,
      fileType: true,
      createdAt: true,
      projectId: true,
    },
  })
}

export async function listProjectFilesForActor(params: {
  userId: string
  role: string
  projectId: string
  search?: string
  allProjects: boolean
  clientProjectIds?: readonly string[]
}) {
  const { userId, role, projectId, search, allProjects, clientProjectIds } = params

  if (role === 'CLIENT') {
    if (!clientProjectIds?.includes(projectId)) throw notFound('Project not found')
  } else if (!(await checkProjectAccess(userId, role, projectId))) {
    throw forbidden('Access denied')
  }

  return listProjectAttachmentsForPicker({
    userId,
    userRole: role,
    projectId: allProjects ? undefined : projectId,
    search,
    clientProjectIds,
  })
}
