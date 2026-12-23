import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { updateDoc } from './docs.service'
import { requireId, requireIds } from '../../shared/lib/test-cleanup-guard'

let userId: string
let accountId: string
let otherAccountId: string
let projectId: string

beforeAll(async () => {
  const user = await prisma.user.create({
    data: {
      email: `link-test-${Date.now()}@test.local`,
      firstName: 'Link',
      lastName: 'Test',
      role: 'OWNER',
      passwordHash: 'x',
    },
  })
  userId = user.id
  const account = await prisma.account.create({
    data: { name: 'Acme Inc.', createdById: userId },
  })
  accountId = account.id
  const otherAccount = await prisma.account.create({
    data: { name: 'Other Co.', createdById: userId },
  })
  otherAccountId = otherAccount.id
  const project = await prisma.project.create({
    data: { name: 'Acme Redesign', accountId, createdById: userId },
  })
  projectId = project.id
})

afterAll(async () => {
  await prisma.doc.deleteMany({ where: { createdById: requireId(userId) } })
  await prisma.project.deleteMany({ where: { id: requireId(projectId) } })
  await prisma.account.deleteMany({ where: { id: { in: requireIds(accountId, otherAccountId) } } })
  await prisma.user.delete({ where: { id: userId } })
  await prisma.$disconnect()
})

describe('updateDoc — link derivation', () => {
  it('derives accountId from projectId on link', async () => {
    const doc = await prisma.doc.create({
      data: { title: 'Root', content: '', createdById: userId, lastEditedById: userId },
    })

    const updated = await updateDoc(userId, doc.id, { projectId })

    expect(updated.projectId).toBe(projectId)
    expect(updated.accountId).toBe(accountId)
  })

  it('clears accountId when projectId is set to null', async () => {
    const doc = await prisma.doc.create({
      data: {
        title: 'Root',
        content: '',
        createdById: userId,
        lastEditedById: userId,
        projectId,
        accountId,
      },
    })

    const updated = await updateDoc(userId, doc.id, { projectId: null })

    expect(updated.projectId).toBeNull()
    expect(updated.accountId).toBeNull()
  })

  it('allows linking to a client alone (no project)', async () => {
    const doc = await prisma.doc.create({
      data: { title: 'Root', content: '', createdById: userId, lastEditedById: userId },
    })

    const updated = await updateDoc(userId, doc.id, { accountId })

    expect(updated.projectId).toBeNull()
    expect(updated.accountId).toBe(accountId)
  })

  it("project's accountId wins over caller-supplied accountId", async () => {
    const doc = await prisma.doc.create({
      data: { title: 'Root', content: '', createdById: userId, lastEditedById: userId },
    })

    const updated = await updateDoc(userId, doc.id, {
      projectId,
      accountId: otherAccountId,
    })

    expect(updated.projectId).toBe(projectId)
    expect(updated.accountId).toBe(accountId)
  })
})

describe('updateDoc — sub-page rejection', () => {
  it('rejects projectId change on a doc that has a parent', async () => {
    const parent = await prisma.doc.create({
      data: { title: 'Parent', content: '', createdById: userId, lastEditedById: userId },
    })
    const child = await prisma.doc.create({
      data: {
        title: 'Child',
        content: '',
        parentId: parent.id,
        createdById: userId,
        lastEditedById: userId,
      },
    })

    await expect(updateDoc(userId, child.id, { projectId })).rejects.toThrow('CANNOT_LINK_SUBPAGE')
    await expect(updateDoc(userId, child.id, { accountId })).rejects.toThrow('CANNOT_LINK_SUBPAGE')

    // Title-only updates on sub-pages still succeed
    const updated = await updateDoc(userId, child.id, { title: 'Renamed' })
    expect(updated.title).toBe('Renamed')
  })
})

describe('updateDoc — cascade to descendants', () => {
  it('updates projectId/accountId on every descendant in a 3-level tree', async () => {
    const root = await prisma.doc.create({
      data: { title: 'R', content: '', createdById: userId, lastEditedById: userId },
    })
    const mid = await prisma.doc.create({
      data: {
        title: 'M',
        content: '',
        parentId: root.id,
        createdById: userId,
        lastEditedById: userId,
      },
    })
    const leaf = await prisma.doc.create({
      data: {
        title: 'L',
        content: '',
        parentId: mid.id,
        createdById: userId,
        lastEditedById: userId,
      },
    })

    await updateDoc(userId, root.id, { projectId })

    const [r, m, l] = await Promise.all([
      prisma.doc.findUnique({ where: { id: root.id } }),
      prisma.doc.findUnique({ where: { id: mid.id } }),
      prisma.doc.findUnique({ where: { id: leaf.id } }),
    ])
    expect(r?.projectId).toBe(projectId)
    expect(r?.accountId).toBe(accountId)
    expect(m?.projectId).toBe(projectId)
    expect(m?.accountId).toBe(accountId)
    expect(l?.projectId).toBe(projectId)
    expect(l?.accountId).toBe(accountId)
  })

  it('cascades null on unlink', async () => {
    const root = await prisma.doc.create({
      data: {
        title: 'R2',
        content: '',
        projectId,
        accountId,
        createdById: userId,
        lastEditedById: userId,
      },
    })
    const child = await prisma.doc.create({
      data: {
        title: 'C2',
        content: '',
        parentId: root.id,
        projectId,
        accountId,
        createdById: userId,
        lastEditedById: userId,
      },
    })

    await updateDoc(userId, root.id, { projectId: null })

    const c = await prisma.doc.findUnique({ where: { id: child.id } })
    expect(c?.projectId).toBeNull()
    expect(c?.accountId).toBeNull()
  })
})
