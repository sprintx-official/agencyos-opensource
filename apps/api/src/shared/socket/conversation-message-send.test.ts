import { Prisma } from '@prisma/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  $transaction: vi.fn(),
  message: { findUnique: vi.fn(), update: vi.fn() },
  conversation: { update: vi.fn() },
  attachment: { updateMany: vi.fn() },
}))
const prismaHard = vi.hoisted(() => ({ message: { findUnique: vi.fn() } }))
const access = vi.hoisted(() => ({ checkConversationAccess: vi.fn() }))
const linkPreview = vi.hoisted(() => ({
  extractUrls: vi.fn(() => [] as string[]),
  fetchLinkPreview: vi.fn(),
}))
const seq = vi.hoisted(() => ({ bumpUpdatedSeq: vi.fn(), nextSeq: vi.fn() }))
const log = vi.hoisted(() => ({ error: vi.fn(), warn: vi.fn(), info: vi.fn() }))
const broadcast = vi.hoisted(() => ({ broadcastConversationUpdated: vi.fn() }))
const create = vi.hoisted(() => ({
  createMessageInTx: vi.fn(),
  emitMessageWithRefs: vi.fn(),
  isQuotableMessage: vi.fn(),
  messageDelivery: vi.fn(() => ({ emitMain: true })),
  resolveDedupCallback: vi.fn(),
  signMessageWithSeq: vi.fn(),
}))
const notifications = vi.hoisted(() => ({
  dispatchForMessage: vi.fn(),
  dispatchForThreadReply: vi.fn(),
  dispatchForMentions: vi.fn(),
  buildSharedRolesForConversation: vi.fn(() => Promise.resolve(new Map())),
}))

vi.mock('../lib/prisma', () => ({ prisma, prismaHard }))
vi.mock('../lib/logger', () => ({ logger: log }))
vi.mock('../lib/conversation-access', () => access)
vi.mock('./conversation-message-create', () => create)
vi.mock('./conversation-references', () => ({
  validateRefsForConversation: vi.fn(() => Promise.resolve({ ok: true, refs: [] })),
  hydrateRefsForReader: vi.fn(() => Promise.resolve([])),
}))
vi.mock('./conversation-notifications', () => notifications)
vi.mock('./conversation-mentions', async () => ({
  ...(await vi.importActual<typeof import('./conversation-mentions')>('./conversation-mentions')),
  resolveMentionRecipients: vi.fn(() => Promise.resolve([])),
}))
vi.mock('./conversation-broadcast', () => broadcast)
vi.mock('../../modules/accounts/account-activity.service', () => ({
  touchAccountActivityForConversation: vi.fn(),
}))
vi.mock('../../modules/project-assistant/ghazi.trigger', () => ({ maybeTriggerGhazi: vi.fn() }))
vi.mock('../lib/avatar', () => ({ signAllAvatars: vi.fn((value: unknown) => value) }))
vi.mock('../lib/link-preview', () => linkPreview)
vi.mock('../../modules/chat-sync/seq', () => seq)
vi.mock('../lib/message-thread-preview', async () => ({
  ...(await vi.importActual<typeof import('../lib/message-thread-preview')>(
    '../lib/message-thread-preview',
  )),
  withLatestThreadReply: vi.fn((value: unknown) => value),
}))

import { sendConversationMessage } from './conversation-message-send'

const conversation = {
  id: 'c1',
  type: 'DIRECT',
  projectId: null,
  accountId: null,
  deletedAt: null,
}
const sender = { userId: 'owner-1', role: 'OWNER' }

function createdMessage() {
  return {
    deduped: false,
    message: {
      id: 'm1',
      sentAt: new Date('2026-11-27T10:00:00.000Z'),
      serverSeq: 1n,
      updatedSeq: 1n,
      parentMessageId: null,
      alsoSendToMain: false,
      metadata: {},
    },
  }
}

describe('sendConversationMessage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    access.checkConversationAccess.mockResolvedValue({ ok: true, conversation })
    create.createMessageInTx.mockResolvedValue(createdMessage())
    linkPreview.extractUrls.mockReturnValue([])
  })

  it('bumps the sync seq when a link preview lands so offline devices pick it up', async () => {
    const preview = { url: 'https://x.dev', title: 'X', description: '' }
    linkPreview.extractUrls.mockReturnValue(['https://x.dev'])
    linkPreview.fetchLinkPreview.mockResolvedValue(preview)
    prisma.$transaction.mockImplementation((fn: (tx: typeof prisma) => unknown) => fn(prisma))
    prisma.message.update.mockResolvedValue({
      id: 'm1',
      metadata: { linkPreview: preview },
      updatedSeq: 1n,
    })
    seq.bumpUpdatedSeq.mockResolvedValue(9n)
    const emit = vi.fn()
    const io = { to: vi.fn(() => ({ emit })) }
    await sendConversationMessage(
      io as never,
      sender,
      { conversationId: 'c1', content: 'see https://x.dev' },
      vi.fn(),
    )

    await vi.waitFor(() => expect(seq.bumpUpdatedSeq).toHaveBeenCalledWith(prisma, 'c1', 'm1'))
    await vi.waitFor(() =>
      expect(create.signMessageWithSeq).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'm1', updatedSeq: 9n }),
      ),
    )
  })

  it('a thread reply bumps its parent so devices that were offline get the new reply count', async () => {
    const created = createdMessage()
    create.createMessageInTx.mockResolvedValue({
      ...created,
      message: { ...created.message, parentMessageId: 'p1' },
    })
    prisma.message.findUnique.mockResolvedValue({ conversationId: 'c1' })
    prisma.$transaction.mockImplementation((fn: (tx: typeof prisma) => unknown) => fn(prisma))
    prisma.message.update.mockResolvedValue({})
    seq.nextSeq.mockResolvedValue(10n)
    const io = { to: vi.fn(() => ({ emit: vi.fn() })) }
    await sendConversationMessage(
      io as never,
      sender,
      { conversationId: 'c1', content: 'reply', parentMessageId: 'p1' },
      vi.fn(),
    )

    expect(seq.nextSeq).toHaveBeenCalledWith(prisma, 'c1')
    expect(prisma.message.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'p1' },
        data: expect.objectContaining({ threadReplyCount: { increment: 1 }, updatedSeq: 10n }),
      }),
    )
    expect(seq.nextSeq.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.message.update.mock.invocationCallOrder[0],
    )
  })

  it('acks the sender before fanning the message out', async () => {
    const ack = vi.fn()
    await sendConversationMessage({} as never, sender, { conversationId: 'c1', content: 'hi' }, ack)

    expect(ack).toHaveBeenCalledWith(expect.objectContaining({ ok: true }))
    expect(ack.mock.invocationCallOrder[0]).toBeLessThan(
      create.emitMessageWithRefs.mock.invocationCallOrder[0],
    )
  })

  it('acks send-failed when message creation throws', async () => {
    create.createMessageInTx.mockRejectedValue(new Error('db down'))
    const ack = vi.fn()
    await sendConversationMessage({} as never, sender, { conversationId: 'c1', content: 'hi' }, ack)

    expect(ack).toHaveBeenCalledWith({ ok: false, error: 'send-failed' })
  })

  it('acks the access reason for an imported chat', async () => {
    access.checkConversationAccess.mockResolvedValue({
      ok: false,
      conversation: null,
      reason: 'not-supported',
    })
    const ack = vi.fn()
    await sendConversationMessage({} as never, sender, { conversationId: 'c1', content: 'hi' }, ack)

    expect(ack).toHaveBeenCalledWith({ ok: false, error: 'not-supported' })
    expect(create.createMessageInTx).not.toHaveBeenCalled()
  })

  it('stores no extra metadata', async () => {
    await sendConversationMessage(
      {} as never,
      sender,
      { conversationId: 'c1', content: 'hi' },
      vi.fn(),
    )

    expect(create.createMessageInTx).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({ metadata: {}, senderId: 'owner-1', platform: 'DIRECT' }),
    )
  })

  describe('a thread reply', () => {
    const emit = vi.fn()
    const io = { to: vi.fn(() => ({ emit })) }

    beforeEach(() => {
      const created = createdMessage()
      create.createMessageInTx.mockResolvedValue({
        ...created,
        message: { ...created.message, parentMessageId: 'p1' },
      })
      prisma.message.findUnique.mockResolvedValue({ conversationId: 'c1' })
      prisma.$transaction.mockImplementation((fn: (tx: typeof prisma) => unknown) => fn(prisma))
      create.signMessageWithSeq.mockImplementation(async (m: Record<string, unknown>) => ({
        ...m,
        updatedSeq: Number(m.updatedSeq),
      }))
    })

    it('bumps the thread parent before conversation:updated and pushes it', async () => {
      prisma.message.update.mockImplementation(async (args: { data: { updatedSeq: bigint } }) => ({
        id: 'p1',
        threadReplyCount: 4,
        updatedSeq: args.data.updatedSeq,
        threadReplies: [],
      }))
      seq.nextSeq.mockResolvedValue(10n)
      await sendConversationMessage(
        io as never,
        sender,
        { conversationId: 'c1', content: 'reply', parentMessageId: 'p1' },
        vi.fn(),
      )
      const parent = emit.mock.calls.findIndex(
        ([e, p]) => e === 'chat:message:updated' && (p as { id: string }).id === 'p1',
      )
      expect(emit.mock.calls[parent]?.[1]).toMatchObject({
        id: 'p1',
        threadReplyCount: 4,
        updatedSeq: 10,
      })
      const thread = create.emitMessageWithRefs.mock.calls.findIndex(
        (c) => c[3] === 'chat:thread:message',
      )
      expect(create.emitMessageWithRefs.mock.invocationCallOrder[thread]).toBeLessThan(
        emit.mock.invocationCallOrder[parent],
      )
      expect(emit.mock.invocationCallOrder[parent]).toBeLessThan(
        broadcast.broadcastConversationUpdated.mock.invocationCallOrder[0],
      )
    })

    it('a failed parent bump is logged and the sender keeps its ok ack', async () => {
      prisma.$transaction.mockRejectedValue(new Error('lock timeout'))
      const ack = vi.fn()
      await sendConversationMessage(
        io as never,
        sender,
        { conversationId: 'c1', content: 'reply', parentMessageId: 'p1' },
        ack,
      )
      expect(ack).toHaveBeenCalledTimes(1)
      expect(ack).toHaveBeenCalledWith(expect.objectContaining({ ok: true }))
      expect(log.error).toHaveBeenCalledWith(expect.anything(), 'thread parent update failed')
      expect(broadcast.broadcastConversationUpdated).toHaveBeenCalled()
    })
  })

  it('acks a resend of a deleted message with its tombstone', async () => {
    const deleted = {
      id: 'm0',
      senderId: 'owner-1',
      deletedAt: new Date('2026-11-29T10:00:00.000Z'),
    }
    prismaHard.message.findUnique.mockResolvedValue(deleted)
    const ack = vi.fn()
    await sendConversationMessage(
      {} as never,
      sender,
      { conversationId: 'c1', content: 'hi', clientMessageId: 'cm-1' },
      ack,
    )
    expect(prismaHard.message.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          conversationId_clientMessageId: { conversationId: 'c1', clientMessageId: 'cm-1' },
        },
      }),
    )
    expect(create.resolveDedupCallback).toHaveBeenCalledWith(deleted, 'owner-1', 'OWNER', ack)
    expect(create.createMessageInTx).not.toHaveBeenCalled()
  })

  it('a create that races into P2002 acks the existing row', async () => {
    const existing = { id: 'm0', senderId: 'owner-1', deletedAt: null }
    prismaHard.message.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(existing)
    create.createMessageInTx.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'test' }),
    )
    const ack = vi.fn()
    await sendConversationMessage(
      {} as never,
      sender,
      { conversationId: 'c1', content: 'hi', clientMessageId: 'cm-1' },
      ack,
    )
    expect(create.resolveDedupCallback).toHaveBeenCalledWith(existing, 'owner-1', 'OWNER', ack)
    expect(ack).not.toHaveBeenCalledWith({ ok: false, error: 'send-failed' })
  })
})
