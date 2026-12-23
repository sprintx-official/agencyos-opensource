import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { prisma, prismaHard } from '../lib/prisma'
import { createMessageInTx, isQuotableMessage } from './conversation-message-create'
import { MESSAGE_INCLUDE } from './conversation-message-shared'
import { requireIds } from '../lib/test-cleanup-guard'

describe('quoted messages', () => {
  let convoId: string
  let otherConvoId: string
  let userId: string
  let originalId: string

  beforeAll(async () => {
    convoId = (await prismaHard.conversation.create({ data: { type: 'CHANNEL' } })).id
    otherConvoId = (await prismaHard.conversation.create({ data: { type: 'CHANNEL' } })).id
    userId = (await prismaHard.user.findFirstOrThrow()).id
    const original = await createMessageInTx(prismaHard, {
      conversationId: convoId,
      senderId: userId,
      content: 'the original',
    })
    originalId = original.message.id
  })

  afterAll(async () => {
    await prismaHard.message.deleteMany({
      where: {
        conversationId: { in: requireIds(convoId, otherConvoId) },
        quotedMessageId: { not: null },
      },
    })
    await prismaHard.message.deleteMany({
      where: { conversationId: { in: requireIds(convoId, otherConvoId) } },
    })
    await prismaHard.conversation.deleteMany({
      where: { id: { in: requireIds(convoId, otherConvoId) } },
    })
  })

  it('returns the quoted message inline with the created reply', async () => {
    const reply = await createMessageInTx(prisma, {
      conversationId: convoId,
      senderId: userId,
      content: 'my reply',
      quotedMessageId: originalId,
    })
    expect(reply.message.quotedMessageId).toBe(originalId)
    expect(reply.message.quotedMessage?.content).toBe('the original')
    expect(reply.message.quotedMessage?.sender?.id).toBe(userId)
  })

  it('quotes and threads are independent', async () => {
    const reply = await createMessageInTx(prisma, {
      conversationId: convoId,
      senderId: userId,
      content: 'quoting inside a thread',
      parentMessageId: originalId,
      quotedMessageId: originalId,
    })
    expect(reply.message.parentMessageId).toBe(originalId)
    expect(reply.message.quotedMessageId).toBe(originalId)
  })

  it('accepts a quote of a live message in the same conversation', async () => {
    await expect(isQuotableMessage(prisma, convoId, originalId)).resolves.toBe(true)
  })

  it('rejects a quote of a message in another conversation', async () => {
    await expect(isQuotableMessage(prisma, otherConvoId, originalId)).resolves.toBe(false)
  })

  it('rejects a quote of a missing message', async () => {
    await expect(
      isQuotableMessage(prisma, convoId, '00000000-0000-0000-0000-000000000000'),
    ).resolves.toBe(false)
  })

  it('rejects a quote of a soft-deleted message', async () => {
    const doomed = await createMessageInTx(prismaHard, {
      conversationId: convoId,
      senderId: userId,
      content: 'about to go',
    })
    await prismaHard.message.update({
      where: { id: doomed.message.id },
      data: { deletedAt: new Date() },
    })
    await expect(isQuotableMessage(prismaHard, convoId, doomed.message.id)).resolves.toBe(false)
  })

  it('keeps the quote readable through the shared message include', async () => {
    const row = await prismaHard.message.findFirstOrThrow({
      where: { conversationId: convoId, quotedMessageId: originalId },
      include: MESSAGE_INCLUDE,
    })
    expect(row.quotedMessage?.id).toBe(originalId)
  })
})
