import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { listAccessibleDocs } from './docs.access-list.service'
import { requireId, requireIds } from '../../shared/lib/test-cleanup-guard'

let userId: string
let projectAId: string
let projectBId: string
let accountId: string

beforeAll(async () => {
  const user = await prisma.user.create({
    data: {
      email: `flag-test-${Date.now()}@t.local`,
      firstName: 'Flag',
      lastName: 'T',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  userId = user.id
  const account = await prisma.account.create({ data: { name: 'A', createdById: userId } })
  accountId = account.id
  const a = await prisma.project.create({
    data: { name: 'A', accountId, createdById: userId },
  })
  const b = await prisma.project.create({
    data: { name: 'B', accountId, createdById: userId },
  })
  projectAId = a.id
  projectBId = b.id
  await prisma.doc.create({
    data: {
      title: 'In A',
      content: '',
      createdById: userId,
      lastEditedById: userId,
      projectId: projectAId,
    },
  })
  await prisma.doc.create({
    data: {
      title: 'In B',
      content: '',
      createdById: userId,
      lastEditedById: userId,
      projectId: projectBId,
    },
  })
})

afterAll(async () => {
  await prisma.doc.deleteMany({ where: { createdById: requireId(userId) } })
  await prisma.project.deleteMany({ where: { id: { in: requireIds(projectAId, projectBId) } } })
  await prisma.account.delete({ where: { id: accountId } })
  await prisma.user.delete({ where: { id: userId } })
  await prisma.$disconnect()
})

describe('listAccessibleDocs — projectId vs allAccessible', () => {
  it('with projectId: returns only docs in that project', async () => {
    const { docs } = await listAccessibleDocs({
      userId,
      userRole: 'BUILDER',
      projectId: projectAId,
    })
    expect(docs.map((d: { title: string }) => d.title).sort()).toEqual(['In A'])
  })

  it('without projectId: returns docs from all accessible projects', async () => {
    const { docs } = await listAccessibleDocs({ userId, userRole: 'BUILDER' })
    expect(docs.map((d: { title: string }) => d.title).sort()).toEqual(['In A', 'In B'])
  })
})
