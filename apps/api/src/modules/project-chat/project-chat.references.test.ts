import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { validateSenderCanReference, hydrateReferences } from './project-chat.references'
import { requireId, requireIds } from '../../shared/lib/test-cleanup-guard'

let ownerId: string
let outsiderId: string
let projectId: string
let accountId: string
let docId: string
let attachmentId: string
let blockerId: string

beforeAll(async () => {
  const owner = await prisma.user.create({
    data: {
      email: `ref-owner-${Date.now()}@t.local`,
      firstName: 'O',
      lastName: 'O',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  ownerId = owner.id
  const outsider = await prisma.user.create({
    data: {
      email: `ref-out-${Date.now()}@t.local`,
      firstName: 'X',
      lastName: 'X',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  outsiderId = outsider.id
  const account = await prisma.account.create({ data: { name: 'A', createdById: ownerId } })
  accountId = account.id
  const project = await prisma.project.create({
    data: { name: 'P', accountId, createdById: ownerId },
  })
  projectId = project.id
  await prisma.projectMember.create({
    data: { projectId, userId: ownerId, role: 'LEAD_BUILDER', assignedById: ownerId },
  })
  const doc = await prisma.doc.create({
    data: { title: 'Secret', content: '', createdById: ownerId, lastEditedById: ownerId },
  })
  docId = doc.id
  const att = await prisma.attachment.create({
    data: {
      fileName: 'a.pdf',
      fileSize: 1,
      mimeType: 'application/pdf',
      storageKey: 'k',
      uploadedById: ownerId,
      projectId,
    },
  })
  attachmentId = att.id
  const blocker = await prisma.blocker.create({
    data: {
      title: 'Waiting on API key',
      blockerFrom: 'Client',
      description: 'Need the prod key before launch',
      assignedToId: ownerId,
      assignedById: ownerId,
      projectId,
    },
  })
  blockerId = blocker.id
})

afterAll(async () => {
  await prisma.blocker.delete({ where: { id: blockerId } })
  await prisma.attachment.delete({ where: { id: attachmentId } })
  await prisma.doc.delete({ where: { id: docId } })
  await prisma.projectMember.deleteMany({ where: { projectId: requireId(projectId) } })
  await prisma.project.delete({ where: { id: projectId } })
  await prisma.account.delete({ where: { id: accountId } })
  await prisma.user.deleteMany({ where: { id: { in: requireIds(ownerId, outsiderId) } } })
  await prisma.$disconnect()
})

describe('validateSenderCanReference', () => {
  it('passes when sender created the doc', async () => {
    await expect(
      validateSenderCanReference(ownerId, 'BUILDER', [{ type: 'doc', id: docId }]),
    ).resolves.toEqual({ ok: true })
  })

  it('fails when sender has no access to doc', async () => {
    const result = await validateSenderCanReference(outsiderId, 'BUILDER', [
      { type: 'doc', id: docId },
    ])
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.deniedId).toBe(docId)
  })

  it('passes for a project-scoped attachment when sender is project member', async () => {
    await expect(
      validateSenderCanReference(ownerId, 'BUILDER', [{ type: 'file', id: attachmentId }]),
    ).resolves.toEqual({ ok: true })
  })

  it('passes for a blocker the sender is assigned to', async () => {
    await expect(
      validateSenderCanReference(ownerId, 'BUILDER', [{ type: 'blocker', id: blockerId }]),
    ).resolves.toEqual({ ok: true })
  })

  it('fails for a blocker the sender cannot see', async () => {
    const result = await validateSenderCanReference(outsiderId, 'BUILDER', [
      { type: 'blocker', id: blockerId },
    ])
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.deniedId).toBe(blockerId)
  })
})

describe('hydrateReferences', () => {
  it('returns full metadata for accessible refs and { allowed: false } for redacted', async () => {
    const result = await hydrateReferences(outsiderId, 'BUILDER', [
      { type: 'doc', id: docId },
      { type: 'file', id: attachmentId },
    ])
    expect(result.find((r) => r.id === docId)).toMatchObject({ allowed: false })
    expect(result.find((r) => r.id === attachmentId)).toMatchObject({ allowed: false })
  })

  it('returns full metadata for the doc owner', async () => {
    const result = await hydrateReferences(ownerId, 'BUILDER', [{ type: 'doc', id: docId }])
    expect(result[0]).toMatchObject({ allowed: true, type: 'doc', title: 'Secret' })
  })

  it('hydrates an accessible blocker with its details', async () => {
    const result = await hydrateReferences(ownerId, 'BUILDER', [{ type: 'blocker', id: blockerId }])
    expect(result[0]).toMatchObject({
      allowed: true,
      type: 'blocker',
      title: 'Waiting on API key',
      status: 'PENDING',
      assignedTo: { id: ownerId },
    })
  })

  it('redacts a blocker the viewer cannot see, but reports it still exists', async () => {
    const result = await hydrateReferences(outsiderId, 'BUILDER', [
      { type: 'blocker', id: blockerId },
    ])
    expect(result[0]).toEqual({ type: 'blocker', id: blockerId, allowed: false, exists: true })
  })

  it('marks a deleted/unknown blocker as not existing', async () => {
    const deleted = await prisma.blocker.create({
      data: {
        title: 'Gone',
        blockerFrom: 'X',
        description: 'X',
        assignedToId: ownerId,
        assignedById: ownerId,
        deletedAt: new Date(),
      },
    })
    try {
      const result = await hydrateReferences(ownerId, 'BUILDER', [
        { type: 'blocker', id: deleted.id },
      ])
      expect(result[0]).toEqual({ type: 'blocker', id: deleted.id, allowed: false, exists: false })
    } finally {
      await prisma.blocker.delete({ where: { id: deleted.id } })
    }
  })
})
