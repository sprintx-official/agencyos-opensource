import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { listProjectAttachmentsForPicker } from './files.access.service'
import { requireId } from '../../shared/lib/test-cleanup-guard'

let userId: string
let projectId: string
let accountId: string
let attachmentId: string

beforeAll(async () => {
  const user = await prisma.user.create({
    data: {
      email: `picker-${Date.now()}@t.local`,
      firstName: 'P',
      lastName: 'T',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  userId = user.id
  const account = await prisma.account.create({ data: { name: 'A', createdById: userId } })
  accountId = account.id
  const project = await prisma.project.create({
    data: { name: 'P', accountId, createdById: userId },
  })
  projectId = project.id
  await prisma.projectMember.create({
    data: { projectId, userId, role: 'SUPPORTING_BUILDER', assignedById: userId },
  })
  const a = await prisma.attachment.create({
    data: {
      fileName: 'spec.pdf',
      fileSize: 1234,
      mimeType: 'application/pdf',
      storageKey: 'x/y',
      uploadedById: userId,
      projectId,
    },
  })
  attachmentId = a.id
})

afterAll(async () => {
  await prisma.attachment.delete({ where: { id: attachmentId } })
  await prisma.projectMember.deleteMany({ where: { projectId: requireId(projectId) } })
  await prisma.project.delete({ where: { id: projectId } })
  await prisma.account.delete({ where: { id: accountId } })
  await prisma.user.delete({ where: { id: userId } })
  await prisma.$disconnect()
})

describe('listProjectAttachmentsForPicker', () => {
  it('returns project files when scoped to a single project', async () => {
    const result = await listProjectAttachmentsForPicker({
      userId,
      userRole: 'BUILDER',
      projectId,
    })
    expect(result.map((a: { fileName: string }) => a.fileName)).toContain('spec.pdf')
  })

  it('filters by search query', async () => {
    const matched = await listProjectAttachmentsForPicker({
      userId,
      userRole: 'BUILDER',
      projectId,
      search: 'spec',
    })
    const unmatched = await listProjectAttachmentsForPicker({
      userId,
      userRole: 'BUILDER',
      projectId,
      search: 'nope',
    })
    expect(matched).toHaveLength(1)
    expect(unmatched).toHaveLength(0)
  })
})
