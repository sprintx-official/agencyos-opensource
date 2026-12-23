import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { prisma, prismaHard } from '../../shared/lib/prisma'
import { createForwards } from './forward-message.service'
import { requireIds } from '../../shared/lib/test-cleanup-guard'

describe('createForwards', () => {
  let userId: string
  let sourceConvoId: string
  let targetConvoId: string
  let sourceMessageId: string

  beforeAll(async () => {
    const user = await prisma.user.create({
      data: {
        email: `forward-seq-${Date.now()}@test.local`,
        passwordHash: 'x',
        firstName: 'Fwd',
        lastName: 'Tester',
        role: 'OWNER',
      },
    })
    userId = user.id

    const source = await prisma.conversation.create({ data: { type: 'CHANNEL', title: 'src' } })
    sourceConvoId = source.id
    const target = await prisma.conversation.create({ data: { type: 'CHANNEL', title: 'dst' } })
    targetConvoId = target.id
    await prisma.conversationMember.createMany({
      data: [sourceConvoId, targetConvoId].map((conversationId) => ({
        conversationId,
        userId,
        addedById: userId,
      })),
    })

    const msg = await prisma.message.create({
      data: {
        conversationId: sourceConvoId,
        senderType: 'TEAM_MEMBER',
        senderId: userId,
        content: 'hello to forward',
        platform: 'INTERNAL',
        messageType: 'TEXT',
        sentAt: new Date(),
      },
    })
    sourceMessageId = msg.id
  })

  afterAll(async () => {
    await prismaHard.conversationMember.deleteMany({
      where: { conversationId: { in: requireIds(sourceConvoId, targetConvoId) } },
    })
    await prismaHard.message.deleteMany({
      where: { conversationId: { in: requireIds(sourceConvoId, targetConvoId) } },
    })
    await prismaHard.conversation.deleteMany({
      where: { id: { in: requireIds(sourceConvoId, targetConvoId) } },
    })
    await prismaHard.user.delete({ where: { id: userId } })
  })

  it('stamps a non-null serverSeq/updatedSeq on the forwarded message', async () => {
    const result = await createForwards({
      userId,
      role: 'OWNER',
      sourceMessageId,
      targetConversationIds: [targetConvoId],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.results).toHaveLength(1)

    const forwarded = result.results[0].message
    expect(forwarded.serverSeq).not.toBeNull()
    expect(forwarded.updatedSeq).not.toBeNull()
    expect(forwarded.serverSeq).toBe(forwarded.updatedSeq)

    const convo = await prisma.conversation.findUniqueOrThrow({
      where: { id: targetConvoId },
      select: { msgSeq: true },
    })
    expect(convo.msgSeq).toBe(forwarded.serverSeq)
  })
})
