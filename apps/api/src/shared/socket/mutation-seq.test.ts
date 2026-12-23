import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { Prisma } from '@prisma/client'
import { prismaHard } from '../lib/prisma'
import { bumpUpdatedSeq } from '../../modules/chat-sync/seq'
import { requireId } from '../lib/test-cleanup-guard'

describe('bumpUpdatedSeq', () => {
  let convoId: string, msgId: string
  beforeAll(async () => {
    convoId = (await prismaHard.conversation.create({ data: { type: 'CHANNEL', msgSeq: 1n } })).id
    const m = await prismaHard.message.create({
      data: {
        conversationId: convoId,
        senderType: 'TEAM_MEMBER',
        content: 'x',
        platform: 'INTERNAL',
        sentAt: new Date(),
        serverSeq: 1n,
        updatedSeq: 1n,
      },
    })
    msgId = m.id
  })
  afterAll(async () => {
    await prismaHard.message.deleteMany({ where: { conversationId: requireId(convoId) } })
    await prismaHard.conversation.delete({ where: { id: convoId } })
  })
  it('raises a message updatedSeq above its serverSeq when mutated', async () => {
    const before = await prismaHard.message.findUniqueOrThrow({ where: { id: msgId } })
    await prismaHard.$transaction((tx: Prisma.TransactionClient) =>
      bumpUpdatedSeq(tx, convoId, msgId),
    )
    const after = await prismaHard.message.findUniqueOrThrow({ where: { id: msgId } })
    expect(Number(after.updatedSeq)).toBeGreaterThan(Number(before.serverSeq))
  })
  it('strictly increases updatedSeq on repeated mutations', async () => {
    const before = await prismaHard.message.findUniqueOrThrow({ where: { id: msgId } })
    await prismaHard.$transaction((tx: Prisma.TransactionClient) =>
      bumpUpdatedSeq(tx, convoId, msgId),
    )
    const after = await prismaHard.message.findUniqueOrThrow({ where: { id: msgId } })
    expect(Number(after.updatedSeq)).toBeGreaterThan(Number(before.updatedSeq))
  })
})
