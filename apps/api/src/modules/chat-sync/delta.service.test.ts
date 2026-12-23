import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { prisma, prismaHard } from '../../shared/lib/prisma'
import { getDelta } from './delta.service'
import { requireId, requireIds } from '../../shared/lib/test-cleanup-guard'

describe('getDelta', () => {
  let convoId: string
  let readUserId: string
  let deliveredUserId: string
  beforeAll(async () => {
    const suffix = Date.now()
    const readUser = await prismaHard.user.create({
      data: {
        email: `delta-read-${suffix}@t.local`,
        firstName: 'Read',
        lastName: 'User',
        role: 'BUILDER',
        passwordHash: 'x',
      },
    })
    const deliveredUser = await prismaHard.user.create({
      data: {
        email: `delta-delivered-${suffix}@t.local`,
        firstName: 'Delivered',
        lastName: 'User',
        role: 'BUILDER',
        passwordHash: 'x',
      },
    })
    readUserId = readUser.id
    deliveredUserId = deliveredUser.id
    const c = await prismaHard.conversation.create({ data: { type: 'CHANNEL' } })
    convoId = c.id
    for (let i = 1; i <= 5; i++) {
      await prismaHard.message.create({
        data: {
          conversationId: convoId,
          senderType: 'TEAM_MEMBER',
          content: `m${i}`,
          platform: 'INTERNAL',
          sentAt: new Date(),
          serverSeq: BigInt(i),
          updatedSeq: BigInt(i),
        },
      })
    }
  })
  afterAll(async () => {
    await prismaHard.message.deleteMany({ where: { conversationId: requireId(convoId) } })
    await prismaHard.conversation.delete({ where: { id: convoId } })
    await prismaHard.user.deleteMany({
      where: { id: { in: requireIds(readUserId, deliveredUserId) } },
    })
  })

  it('returns rows after the cursor ascending by updatedSeq, capped by limit, with hasMore', async () => {
    const page = await getDelta(prismaHard, convoId, 0n, 3)
    expect(page.rows.map((r) => r.content)).toEqual(['m1', 'm2', 'm3'])
    expect(page.hasMore).toBe(true)
  })

  it('returns the remainder and hasMore=false on the last page', async () => {
    const page = await getDelta(prismaHard, convoId, 3n, 3)
    expect(page.rows.map((r) => r.content)).toEqual(['m4', 'm5'])
    expect(page.hasMore).toBe(false)
  })

  it('includes soft-deleted tombstones so clients learn of deletions', async () => {
    const m = await prismaHard.message.create({
      data: {
        conversationId: convoId,
        senderType: 'TEAM_MEMBER',
        content: 'gone',
        platform: 'INTERNAL',
        sentAt: new Date(),
        serverSeq: 6n,
        updatedSeq: 6n,
        deletedAt: new Date(),
      },
    })
    const page = await getDelta(prismaHard, convoId, 5n, 10)
    expect(page.rows.find((r) => r.id === m.id)).toBeTruthy()
  })

  it('DROPS tombstones when given the soft-delete-filtered client (why callers must use prismaHard)', async () => {
    const m = await prismaHard.message.create({
      data: {
        conversationId: convoId,
        senderType: 'TEAM_MEMBER',
        content: 'gone2',
        platform: 'INTERNAL',
        sentAt: new Date(),
        serverSeq: 7n,
        updatedSeq: 7n,
        deletedAt: new Date(),
      },
    })
    const hardPage = await getDelta(prismaHard, convoId, 6n, 10)
    expect(hardPage.rows.find((r) => r.id === m.id)).toBeTruthy()
    const softPage = await getDelta(prisma, convoId, 6n, 10)
    expect(softPage.rows.find((r) => r.id === m.id)).toBeUndefined()
  })

  it('rows carry MESSAGE_INCLUDE relations (sender, reactions) so PULL matches live', async () => {
    const m = await prismaHard.message.create({
      data: {
        conversationId: convoId,
        senderType: 'TEAM_MEMBER',
        senderId: readUserId,
        content: 'with relations',
        platform: 'INTERNAL',
        sentAt: new Date(),
        serverSeq: 8n,
        updatedSeq: 8n,
      },
    })
    await prismaHard.messageReaction.create({
      data: { messageId: m.id, userId: readUserId, emoji: '👍' },
    })
    const page = await getDelta(prismaHard, convoId, 7n, 10)
    const row = page.rows.find((r) => r.id === m.id)
    expect(row).toBeTruthy()
    expect(row!.sender?.id).toBe(readUserId)
    expect(row!.reactions).toHaveLength(1)
    expect(row!.reactions[0].emoji).toBe('👍')
  })
})
