import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { listConversationMessages } from '../../shared/lib/conversation-messages'
import { requireId, requireIds } from '../../shared/lib/test-cleanup-guard'

let ownerId: string
let outsiderId: string
let projectId: string
let conversationId: string
let accountId: string
let docId: string
let messageId: string

beforeAll(async () => {
  const o = await prisma.user.create({
    data: {
      email: `hyd-o-${Date.now()}@t.local`,
      firstName: 'O',
      lastName: 'O',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  ownerId = o.id
  const x = await prisma.user.create({
    data: {
      email: `hyd-x-${Date.now()}@t.local`,
      firstName: 'X',
      lastName: 'X',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  outsiderId = x.id
  const account = await prisma.account.create({ data: { name: 'A', createdById: ownerId } })
  accountId = account.id
  const project = await prisma.project.create({
    data: { name: 'P', accountId, createdById: ownerId },
  })
  projectId = project.id
  await prisma.projectMember.createMany({
    data: [
      { projectId, userId: ownerId, role: 'LEAD_BUILDER', assignedById: ownerId },
      { projectId, userId: outsiderId, role: 'SUPPORTING_BUILDER', assignedById: ownerId },
    ],
  })
  const conv = await prisma.conversation.create({
    data: { type: 'PROJECT_CHAT', accountId, projectId, platform: 'INTERNAL' },
  })
  conversationId = conv.id
  const doc = await prisma.doc.create({
    data: { title: 'Hidden Title', content: '', createdById: ownerId, lastEditedById: ownerId },
  })
  docId = doc.id
  const m = await prisma.message.create({
    data: {
      conversationId,
      senderType: 'TEAM_MEMBER',
      senderId: ownerId,
      content: 'check this [doc: Hidden Title]',
      platform: 'INTERNAL',
      messageType: 'TEXT',
      sentAt: new Date(),
      projectId,
      accountId,
      metadata: { references: [{ type: 'doc', id: docId }] },
    },
  })
  messageId = m.id
})

afterAll(async () => {
  await prisma.message.delete({ where: { id: messageId } })
  await prisma.conversation.delete({ where: { id: conversationId } })
  await prisma.doc.delete({ where: { id: docId } })
  await prisma.projectMember.deleteMany({ where: { projectId: requireId(projectId) } })
  await prisma.project.delete({ where: { id: projectId } })
  await prisma.account.delete({ where: { id: accountId } })
  await prisma.user.deleteMany({ where: { id: { in: requireIds(ownerId, outsiderId) } } })
  await prisma.$disconnect()
})

describe('listConversationMessages — references hydration', () => {
  it('returns full title to the owner', async () => {
    const { data } = await listConversationMessages(
      conversationId,
      { userId: ownerId, role: 'BUILDER' },
      { limit: 50 },
      { withReferences: true },
    )
    const target = data.find((m: { id: string }) => m.id === messageId)
    expect(target).toBeDefined()
    expect(target!.references?.[0]).toMatchObject({
      type: 'doc',
      allowed: true,
      title: 'Hidden Title',
    })
  })

  it('redacts title for an outsider without share', async () => {
    const { data } = await listConversationMessages(
      conversationId,
      { userId: outsiderId, role: 'BUILDER' },
      { limit: 50 },
      { withReferences: true },
    )
    const target = data.find((m: { id: string }) => m.id === messageId)
    expect(target).toBeDefined()
    expect(target!.references?.[0]).toEqual({ type: 'doc', id: docId, allowed: false })
  })
})
