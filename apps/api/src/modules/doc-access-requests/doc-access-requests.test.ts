import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import {
  createOrReuseRequest,
  grantRequest,
  denyRequestForGrantor,
} from './doc-access-requests.service'
import { requireId, requireIds } from '../../shared/lib/test-cleanup-guard'

let ownerId: string
let secondGrantorId: string
let requesterId: string
let docId: string

beforeAll(async () => {
  const o = await prisma.user.create({
    data: {
      email: `req-o-${Date.now()}@t.local`,
      firstName: 'O',
      lastName: 'O',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  ownerId = o.id
  const g = await prisma.user.create({
    data: {
      email: `req-g-${Date.now()}@t.local`,
      firstName: 'G',
      lastName: 'G',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  secondGrantorId = g.id
  const r = await prisma.user.create({
    data: {
      email: `req-r-${Date.now()}@t.local`,
      firstName: 'R',
      lastName: 'R',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  requesterId = r.id
  const d = await prisma.doc.create({
    data: { title: 'X', content: '', createdById: ownerId, lastEditedById: ownerId },
  })
  docId = d.id
  // Second grantor via EDIT share — needed to validate per-grantor deny semantics.
  await prisma.docShare.create({
    data: { docId, userId: secondGrantorId, permission: 'EDIT' },
  })
})

afterAll(async () => {
  await prisma.notification.deleteMany({ where: { entityType: 'DOC' } })
  await prisma.docAccessRequest.deleteMany({ where: { docId: requireId(docId) } })
  await prisma.docShare.deleteMany({ where: { docId: requireId(docId) } })
  await prisma.doc.delete({ where: { id: docId } })
  await prisma.user.deleteMany({
    where: { id: { in: requireIds(ownerId, secondGrantorId, requesterId) } },
  })
  await prisma.$disconnect()
})

describe('createOrReuseRequest', () => {
  it('creates a PENDING request the first time', async () => {
    const r = await createOrReuseRequest({ docId, requesterId })
    expect(r.status).toBe('PENDING')
  })

  it('is idempotent on a second call (same row id)', async () => {
    const a = await createOrReuseRequest({ docId, requesterId })
    const b = await createOrReuseRequest({ docId, requesterId })
    expect(b.id).toBe(a.id)
  })

  it('transitions a DENIED row back to PENDING on re-request', async () => {
    const existing = await prisma.docAccessRequest.findFirst({ where: { docId, requesterId } })
    if (!existing) throw new Error('test setup')
    await prisma.docAccessRequest.update({
      where: { id: existing.id },
      data: { status: 'DENIED', resolvedById: ownerId, resolvedAt: new Date() },
    })

    const reopened = await createOrReuseRequest({ docId, requesterId })
    expect(reopened.id).toBe(existing.id)
    expect(reopened.status).toBe('PENDING')
    expect(reopened.resolvedById).toBeNull()
    expect(reopened.resolvedAt).toBeNull()
  })
})

describe('grantRequest', () => {
  it('marks the request GRANTED and creates a DocShare(VIEW)', async () => {
    const req = await prisma.docAccessRequest.findFirst({ where: { docId, requesterId } })
    if (!req) throw new Error('setup missing')

    await grantRequest({ requestId: req.id, docId, grantorId: ownerId })

    const updated = await prisma.docAccessRequest.findUnique({ where: { id: req.id } })
    expect(updated?.status).toBe('GRANTED')
    expect(updated?.resolvedById).toBe(ownerId)

    const share = await prisma.docShare.findFirst({ where: { docId, userId: requesterId } })
    expect(share?.permission).toBe('VIEW')
  })

  it('grant on an already-resolved request is a no-op', async () => {
    const req = await prisma.docAccessRequest.findFirst({ where: { docId, requesterId } })
    if (!req) throw new Error('setup missing')
    const beforeShares = await prisma.docShare.count({ where: { docId, userId: requesterId } })
    await grantRequest({ requestId: req.id, docId, grantorId: ownerId })
    const afterShares = await prisma.docShare.count({ where: { docId, userId: requesterId } })
    expect(afterShares).toBe(beforeShares)
  })
})

describe('denyRequestForGrantor', () => {
  it('first denial dismisses that grantor only and leaves the request PENDING', async () => {
    const req = await prisma.docAccessRequest.findFirst({ where: { docId, requesterId } })
    if (!req) throw new Error('setup missing')
    await prisma.docAccessRequest.update({
      where: { id: req.id },
      data: { status: 'PENDING', deniedByIds: [], resolvedById: null, resolvedAt: null },
    })
    await prisma.notification.deleteMany({ where: { entityType: 'DOC', entityId: req.id } })
    await prisma.notification.createMany({
      data: [
        {
          userId: ownerId,
          type: 'DOC_ACCESS_REQUEST',
          entityType: 'DOC',
          entityId: req.id,
          title: 'x',
          body: 'y',
        },
        {
          userId: secondGrantorId,
          type: 'DOC_ACCESS_REQUEST',
          entityType: 'DOC',
          entityId: req.id,
          title: 'x',
          body: 'y',
        },
      ],
    })

    await denyRequestForGrantor({ requestId: req.id, docId, grantorId: ownerId })

    const stillPending = await prisma.docAccessRequest.findUnique({ where: { id: req.id } })
    expect(stillPending?.status).toBe('PENDING')
    expect(stillPending?.deniedByIds).toEqual([ownerId])

    const ownerNotif = await prisma.notification.findFirst({
      where: { userId: ownerId, entityId: req.id },
    })
    expect(ownerNotif?.isRead).toBe(true)

    const otherNotif = await prisma.notification.findFirst({
      where: { userId: secondGrantorId, entityId: req.id },
    })
    expect(otherNotif?.isRead).toBe(false)
  })

  it('dismiss still works after grantor pre-marked the notification read', async () => {
    const req = await prisma.docAccessRequest.findFirst({ where: { docId, requesterId } })
    if (!req) throw new Error('setup missing')
    await prisma.docAccessRequest.update({
      where: { id: req.id },
      data: { status: 'PENDING', deniedByIds: [], resolvedById: null, resolvedAt: null },
    })
    await prisma.notification.deleteMany({ where: { entityType: 'DOC', entityId: req.id } })
    await prisma.notification.create({
      data: {
        userId: ownerId,
        type: 'DOC_ACCESS_REQUEST',
        entityType: 'DOC',
        entityId: req.id,
        title: 'x',
        body: 'y',
        // Simulates the user hitting "Mark all as read" before clicking Dismiss.
        isRead: true,
      },
    })

    await denyRequestForGrantor({ requestId: req.id, docId, grantorId: ownerId })

    const updated = await prisma.docAccessRequest.findUnique({ where: { id: req.id } })
    expect(updated?.deniedByIds).toContain(ownerId)
  })

  it('marks request DENIED when last grantor denies', async () => {
    const req = await prisma.docAccessRequest.findFirst({ where: { docId, requesterId } })
    if (!req) throw new Error('setup missing')
    // Reset to PENDING with first grantor already denied so this test only
    // exercises the "last grantor flips status" transition.
    await prisma.docAccessRequest.update({
      where: { id: req.id },
      data: { status: 'PENDING', deniedByIds: [ownerId], resolvedById: null, resolvedAt: null },
    })

    await denyRequestForGrantor({ requestId: req.id, docId, grantorId: secondGrantorId })

    const final = await prisma.docAccessRequest.findUnique({ where: { id: req.id } })
    expect(final?.status).toBe('DENIED')
    expect(final?.resolvedById).toBe(secondGrantorId)
    expect(final?.deniedByIds).toEqual(expect.arrayContaining([ownerId, secondGrantorId]))
  })
})
