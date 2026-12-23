import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { prisma, prismaHard } from '../lib/prisma'
import { createMessageInTx } from './conversation-message-create'
import { requireId } from '../lib/test-cleanup-guard'

describe('createMessageInTx', () => {
  let convoId: string
  let userId: string

  beforeAll(async () => {
    convoId = (await prismaHard.conversation.create({ data: { type: 'CHANNEL' } })).id
    userId = (await prismaHard.user.findFirstOrThrow()).id
  })

  afterAll(async () => {
    await prismaHard.message.deleteMany({ where: { conversationId: requireId(convoId) } })
    await prismaHard.conversation.delete({ where: { id: convoId } })
  })

  it('stamps consecutive serverSeq with updatedSeq === serverSeq', async () => {
    const a = await createMessageInTx(prismaHard, {
      conversationId: convoId,
      senderId: userId,
      content: 'a',
    })
    const b = await createMessageInTx(prismaHard, {
      conversationId: convoId,
      senderId: userId,
      content: 'b',
    })
    expect(a.deduped).toBe(false)
    expect(b.deduped).toBe(false)
    expect(Number(b.message.serverSeq)).toBe(Number(a.message.serverSeq) + 1)
    expect(Number(a.message.updatedSeq)).toBe(Number(a.message.serverSeq))
  })

  it('dedupes by clientMessageId without assigning a new seq', async () => {
    const clientMessageId = `cmid-${Date.now()}`
    const first = await createMessageInTx(prismaHard, {
      conversationId: convoId,
      senderId: userId,
      content: 'dedupe',
      clientMessageId,
    })
    const before = await prismaHard.conversation.findUniqueOrThrow({
      where: { id: convoId },
      select: { msgSeq: true },
    })
    const second = await createMessageInTx(prismaHard, {
      conversationId: convoId,
      senderId: userId,
      content: 'dedupe',
      clientMessageId,
    })
    const after = await prismaHard.conversation.findUniqueOrThrow({
      where: { id: convoId },
      select: { msgSeq: true },
    })
    expect(first.deduped).toBe(false)
    expect(second.deduped).toBe(true)
    expect(second.message.id).toBe(first.message.id)
    expect(Number(second.message.serverSeq)).toBe(Number(first.message.serverSeq))
    expect(after.msgSeq).toBe(before.msgSeq)
  })

  // The soft-delete extension rewrites findUnique -> findFirst and injects deletedAt.
  // findFirst rejects the composite-unique shorthand (conversationId_clientMessageId),
  // so the dedup lookup threw "Invalid findFirst invocation" and every send failed with
  // 'send-failed'. prismaHard (used above) bypasses the extension and never caught it.
  it('dedupes through the soft-delete-extended client (composite-key findUnique)', async () => {
    const clientMessageId = `cmid-ext-${Date.now()}`
    const first = await createMessageInTx(prisma, {
      conversationId: convoId,
      senderId: userId,
      content: 'ext-dedupe',
      clientMessageId,
    })
    const second = await createMessageInTx(prisma, {
      conversationId: convoId,
      senderId: userId,
      content: 'ext-dedupe',
      clientMessageId,
    })
    expect(first.deduped).toBe(false)
    expect(second.deduped).toBe(true)
    expect(second.message.id).toBe(first.message.id)
  })
})
