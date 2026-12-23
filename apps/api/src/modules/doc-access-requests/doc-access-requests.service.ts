import type { Server } from 'socket.io'
import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { dispatch } from '../notifications/notification-dispatcher'
import { canAccessDoc } from '../docs/docs.access.service'

export class DocAccessRequestError extends Error {
  constructor(
    public code: 'ALREADY_DENIED',
    message: string,
  ) {
    super(message)
  }
}

export async function createOrReuseRequest(params: {
  docId: string
  requesterId: string
  messageId?: string
}) {
  const { docId, requesterId, messageId } = params

  const existingPending = await prisma.docAccessRequest.findFirst({
    where: { docId, requesterId, status: 'PENDING' },
  })
  if (existingPending) return existingPending

  const existingDenied = await prisma.docAccessRequest.findFirst({
    where: { docId, requesterId, status: 'DENIED' },
  })
  if (existingDenied) {
    // Re-request keeps the original createdAt for audit history.
    return prisma.docAccessRequest.update({
      where: { id: existingDenied.id },
      data: {
        status: 'PENDING',
        resolvedById: null,
        resolvedAt: null,
        deniedByIds: [],
        messageId: messageId ?? existingDenied.messageId,
      },
    })
  }

  // Concurrent first requests race the unique (docId, requesterId, status) constraint; on conflict return the existing row.
  try {
    return await prisma.docAccessRequest.create({
      data: { docId, requesterId, messageId },
    })
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      const concurrent = await prisma.docAccessRequest.findFirst({
        where: { docId, requesterId, status: 'PENDING' },
      })
      if (concurrent) return concurrent
    }
    throw err
  }
}

// Grantors are the doc creator + EDIT-share holders; the chat sender only counts if they can already grant.
async function listGrantorsForDoc(
  docId: string,
  sender?: { id: string; role: string },
): Promise<string[]> {
  const doc = await prisma.doc.findUnique({
    where: { id: docId },
    select: { createdById: true, shares: { select: { userId: true, permission: true } } },
  })
  if (!doc) return []

  const grantors = new Set<string>()
  grantors.add(doc.createdById)
  for (const s of doc.shares) {
    if (s.permission === 'EDIT') grantors.add(s.userId)
  }
  if (sender && !grantors.has(sender.id)) {
    const { permission } = await canAccessDoc(sender.id, docId, sender.role)
    if (permission === 'CREATOR' || permission === 'EDIT') {
      grantors.add(sender.id)
    }
  }
  return Array.from(grantors)
}

export async function isUserGrantorForDoc(
  userId: string,
  userRole: string,
  docId: string,
): Promise<boolean> {
  if (userRole === 'OWNER') return true
  const { allowed, permission } = await canAccessDoc(userId, docId, userRole)
  if (!allowed) return false
  return permission === 'CREATOR' || permission === 'EDIT'
}

export async function prepareAccessRequestNotification(params: {
  docId: string
  requesterId: string
  messageId?: string
}): Promise<{ grantorIds: string[]; docTitle: string; requesterName: string }> {
  const { docId, requesterId, messageId } = params

  let sender: { id: string; role: string } | undefined
  if (messageId) {
    const msg = await prisma.message.findUnique({
      where: { id: messageId },
      select: { sender: { select: { id: true, role: true } } },
    })
    if (msg?.sender) sender = { id: msg.sender.id, role: msg.sender.role }
  }

  const [grantorIds, doc, requester] = await Promise.all([
    listGrantorsForDoc(docId, sender),
    prisma.doc.findUnique({ where: { id: docId }, select: { title: true } }),
    prisma.user.findUnique({
      where: { id: requesterId },
      select: { firstName: true, lastName: true },
    }),
  ])

  return {
    grantorIds,
    docTitle: doc?.title ?? 'Untitled doc',
    requesterName: requester ? `${requester.firstName} ${requester.lastName}` : 'A teammate',
  }
}

export async function fanoutAccessRequestNotifications(
  io: Server,
  params: {
    requestId: string
    docId: string
    requesterId: string
    grantorIds: string[]
    docTitle: string
    requesterName: string
  },
) {
  const { requesterId, grantorIds, docTitle, requesterName, requestId } = params
  await dispatch(io, {
    recipientIds: grantorIds.filter((id) => id !== requesterId),
    type: 'DOC_ACCESS_REQUEST',
    persist: true,
    dedup: { entityType: 'DOC', entityId: requestId },
    payload: {
      title: 'Access requested',
      body: `${requesterName} is asking for access to "${docTitle}"`,
      tag: `doc-access-request:${requestId}`,
      projectId: null,
    },
  })
}

export async function grantRequest(params: {
  requestId: string
  docId: string
  grantorId: string
}): Promise<{ docId: string; requesterId: string } | null> {
  const { requestId, docId, grantorId } = params
  const req = await prisma.docAccessRequest.findUnique({ where: { id: requestId } })
  if (!req || req.docId !== docId) return null
  if (req.status === 'DENIED') {
    throw new DocAccessRequestError('ALREADY_DENIED', 'This access request was already denied')
  }
  if (req.status !== 'PENDING') return { docId: req.docId, requesterId: req.requesterId }

  await prisma.$transaction([
    prisma.docShare.upsert({
      where: { docId_userId: { docId: req.docId, userId: req.requesterId } },
      update: { permission: 'VIEW' },
      create: { docId: req.docId, userId: req.requesterId, permission: 'VIEW' },
    }),
    prisma.docAccessRequest.update({
      where: { id: req.id },
      data: { status: 'GRANTED', resolvedById: grantorId, resolvedAt: new Date() },
    }),
    prisma.notification.updateMany({
      where: {
        type: 'DOC_ACCESS_REQUEST',
        entityType: 'DOC',
        entityId: req.id,
        isRead: false,
      },
      data: { isRead: true },
    }),
  ])

  return { docId: req.docId, requesterId: req.requesterId }
}

export async function denyRequestForGrantor(params: {
  requestId: string
  docId: string
  grantorId: string
}): Promise<void> {
  const { requestId, docId, grantorId } = params

  const req = await prisma.docAccessRequest.findUnique({
    where: { id: requestId },
    select: { id: true, docId: true, status: true, deniedByIds: true },
  })
  if (!req || req.docId !== docId || req.status !== 'PENDING') return

  // Mark read even if already read, so re-dismissing a cleared notification still records the denial.
  await prisma.notification.updateMany({
    where: {
      type: 'DOC_ACCESS_REQUEST',
      entityType: 'DOC',
      entityId: requestId,
      userId: grantorId,
    },
    data: { isRead: true },
  })

  if (req.deniedByIds.includes(grantorId)) return

  // Denial is tracked apart from read state: the request flips to DENIED only when every grantor denied.
  const updated = await prisma.docAccessRequest.update({
    where: { id: requestId },
    data: { deniedByIds: { push: grantorId } },
    select: { docId: true, deniedByIds: true },
  })

  const grantorIds = await listGrantorsForDoc(updated.docId)
  const allDenied =
    grantorIds.length > 0 && grantorIds.every((id) => updated.deniedByIds.includes(id))
  if (allDenied) {
    await prisma.docAccessRequest.updateMany({
      where: { id: requestId, status: 'PENDING' },
      data: { status: 'DENIED', resolvedById: grantorId, resolvedAt: new Date() },
    })
  }
}

export async function loadAccessRequestForUser(params: {
  requestId: string
  userId: string
  userRole: string
}): Promise<
  | {
      ok: true
      data: { id: string; docId: string; requesterId: string; status: string }
    }
  | { ok: false }
> {
  const { requestId, userId, userRole } = params
  const r = await prisma.docAccessRequest.findUnique({
    where: { id: requestId },
    select: { id: true, docId: true, requesterId: true, status: true },
  })
  if (!r) return { ok: false }

  const authorized =
    userRole === 'OWNER' ||
    r.requesterId === userId ||
    (await isUserGrantorForDoc(userId, userRole, r.docId))
  if (!authorized) return { ok: false }

  return { ok: true, data: r }
}
