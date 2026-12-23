import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { listAccessibleDocs } from './docs.access-list.service'
import { requireId } from '../../shared/lib/test-cleanup-guard'

let userId: string

beforeAll(async () => {
  const user = await prisma.user.create({
    data: {
      email: `childcount-test-${Date.now()}@t.local`,
      firstName: 'CC',
      lastName: 'T',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  userId = user.id
  const parent = await prisma.doc.create({
    data: { title: 'CC Parent', content: '', createdById: userId, lastEditedById: userId },
  })
  await prisma.doc.create({
    data: {
      title: 'CC Child 1',
      content: '',
      createdById: userId,
      lastEditedById: userId,
      parentId: parent.id,
    },
  })
  await prisma.doc.create({
    data: {
      title: 'CC Child 2',
      content: '',
      createdById: userId,
      lastEditedById: userId,
      parentId: parent.id,
    },
  })
  await prisma.doc.create({
    data: { title: 'CC Lonely', content: '', createdById: userId, lastEditedById: userId },
  })
})

afterAll(async () => {
  await prisma.doc.deleteMany({ where: { createdById: requireId(userId) } })
  await prisma.user.delete({ where: { id: userId } })
  await prisma.$disconnect()
})

describe('listAccessibleDocs — childCount', () => {
  it('reports non-deleted child count on top-level docs (non-owner branch)', async () => {
    const { docs } = await listAccessibleDocs({ userId, userRole: 'BUILDER' })
    const parent = docs.find((d: { title: string }) => d.title === 'CC Parent')
    const lonely = docs.find((d: { title: string }) => d.title === 'CC Lonely')
    expect(parent?.childCount).toBe(2)
    expect(lonely?.childCount).toBe(0)
  })

  it('reports child count on top-level docs (owner branch)', async () => {
    const { docs } = await listAccessibleDocs({ userId, userRole: 'OWNER' })
    const parent = docs.find((d: { title: string }) => d.title === 'CC Parent')
    expect(parent?.childCount).toBe(2)
  })

  it('excludes soft-deleted children from childCount', async () => {
    await prisma.doc.updateMany({
      where: { title: 'CC Child 1', createdById: requireId(userId) },
      data: { deletedAt: new Date() },
    })
    const { docs } = await listAccessibleDocs({ userId, userRole: 'BUILDER' })
    const parent = docs.find((d: { title: string }) => d.title === 'CC Parent')
    expect(parent?.childCount).toBe(1)
  })
})
