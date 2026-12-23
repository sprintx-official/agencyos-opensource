import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { ensureHuddleStartedMessage, markHuddleStartedMessageEnded } from './calls.huddle-state'

const mocks = vi.hoisted(() => ({
  nextSeq: vi.fn(),
  bumpUpdatedSeq: vi.fn(),
  emit: vi.fn(),
  txMessageFindUnique: vi.fn(),
  txMessageCreate: vi.fn(),
  messageFindUnique: vi.fn(),
}))

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    $transaction: vi.fn(async (fn) =>
      fn({
        message: {
          findUnique: mocks.txMessageFindUnique,
          create: mocks.txMessageCreate,
        },
      }),
    ),
    message: {
      findFirst: vi.fn(),
      findUnique: mocks.messageFindUnique,
    },
  },
}))

vi.mock('../chat-sync/seq', () => ({
  nextSeq: mocks.nextSeq,
  bumpUpdatedSeq: mocks.bumpUpdatedSeq,
}))

vi.mock('../../shared/lib/avatar', () => ({
  signAllAvatars: vi.fn(async (value) => value),
}))

vi.mock('../../shared/socket/index', () => ({
  getIO: vi.fn(() => ({ to: vi.fn(() => ({ emit: mocks.emit })) })),
}))

vi.mock('../../shared/socket/conversation-message-shared', () => ({
  MESSAGE_INCLUDE: {},
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: {
    warn: vi.fn(),
  },
}))

describe('huddle started message state', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('creates a deterministic huddle started message when one is missing', async () => {
    const sentAt = new Date('2026-06-15T12:00:00.000Z')
    vi.mocked(prisma.message.findFirst).mockResolvedValue(null)
    mocks.txMessageFindUnique.mockResolvedValue(null)
    mocks.nextSeq.mockResolvedValue(41n)
    mocks.txMessageCreate.mockImplementation(async ({ data }) => {
      mocks.messageFindUnique.mockResolvedValue({
        id: 'message-1',
        ...data,
        reactions: [],
        readReceipts: [],
        sender: null,
      })
      return { id: 'message-1' }
    })

    const result = await ensureHuddleStartedMessage({
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'user-1',
      platform: 'INTERNAL',
      projectId: 'project-1',
      accountId: null,
      sentAt,
    })

    expect(result.created).toBe(true)
    expect(prisma.message.findFirst).toHaveBeenCalledWith({
      where: {
        conversationId: 'conversation-1',
        messageType: 'HUDDLE_STARTED',
        metadata: { path: ['huddleId'], equals: 'huddle-1' },
      },
      include: {},
      orderBy: { sentAt: 'desc' },
    })
    expect(mocks.txMessageCreate).toHaveBeenCalledWith({
      data: {
        conversationId: 'conversation-1',
        senderType: 'TEAM_MEMBER',
        senderId: 'user-1',
        content: '',
        platform: 'INTERNAL',
        messageType: 'HUDDLE_STARTED',
        sentAt,
        metadata: {
          huddleId: 'huddle-1',
          conversationId: 'conversation-1',
          recording: null,
        },
        projectId: 'project-1',
        accountId: null,
        parentMessageId: null,
        alsoSendToMain: false,
        quotedMessageId: null,
        clientMessageId: 'huddle-started:huddle-1',
        serverSeq: 41n,
        updatedSeq: 41n,
      },
      select: { id: true },
    })
    expect(result.message.id).toBe('message-1')
  })

  it('can create a missing huddle started message with active recording metadata', async () => {
    const sentAt = new Date('2026-06-15T12:00:00.000Z')
    vi.mocked(prisma.message.findFirst).mockResolvedValue(null)
    mocks.txMessageFindUnique.mockResolvedValue(null)
    mocks.nextSeq.mockResolvedValue(42n)
    mocks.txMessageCreate.mockImplementation(async ({ data }) => {
      mocks.messageFindUnique.mockResolvedValue({
        id: 'message-1',
        ...data,
        reactions: [],
        readReceipts: [],
        sender: null,
      })
      return { id: 'message-1' }
    })

    await ensureHuddleStartedMessage({
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'user-1',
      platform: 'INTERNAL',
      projectId: 'project-1',
      accountId: null,
      sentAt,
      metadata: {
        recording: {
          meetingId: 'meeting-1',
          startedAt: '2026-06-15T12:01:00.000Z',
          status: 'PROCESSING_LIVE',
        },
      },
    })

    expect(mocks.txMessageCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        metadata: {
          huddleId: 'huddle-1',
          conversationId: 'conversation-1',
          recording: {
            meetingId: 'meeting-1',
            startedAt: '2026-06-15T12:01:00.000Z',
            status: 'PROCESSING_LIVE',
          },
        },
      }),
      select: { id: true },
    })
  })

  it('returns the existing huddle started message without creating a duplicate', async () => {
    const existing = {
      id: 'message-1',
      conversationId: 'conversation-1',
      metadata: { huddleId: 'huddle-1' },
    }
    vi.mocked(prisma.message.findFirst).mockResolvedValue(existing)

    const result = await ensureHuddleStartedMessage({
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'user-1',
      platform: 'INTERNAL',
      projectId: null,
      accountId: null,
      sentAt: new Date('2026-06-15T12:00:00.000Z'),
    })

    expect(result).toEqual({ created: false, message: existing })
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('locks the chat before the huddle card and stamps updatedSeq in the same update', async () => {
    vi.mocked(prisma.message.findFirst).mockResolvedValue({ id: 'card-1' } as never)
    const row = { id: 'card-1', serverSeq: 3n, updatedSeq: 3n, metadata: {}, threadReplies: [] }
    const queryRaw = vi.fn()
    const update = vi.fn(async (args: { data: { updatedSeq: bigint } }) => ({
      ...row,
      updatedSeq: args.data.updatedSeq,
    }))
    vi.mocked(prisma.$transaction).mockImplementation(async (fn: never) =>
      (fn as (tx: unknown) => unknown)({
        $queryRaw: queryRaw,
        message: { findUnique: vi.fn(async () => row), update },
      }),
    )
    mocks.nextSeq.mockResolvedValue(11n)
    await markHuddleStartedMessageEnded('conv-1', 'h1', {
      endedAt: '2026-11-29T10:05:00.000Z',
      durationSeconds: 300,
      participantCount: 2,
      startedAt: '2026-11-29T10:00:00.000Z',
      participants: [],
    })
    expect(mocks.nextSeq).toHaveBeenCalledWith(expect.anything(), 'conv-1')
    expect(mocks.nextSeq.mock.invocationCallOrder[0]).toBeLessThan(
      queryRaw.mock.invocationCallOrder[0],
    )
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ updatedSeq: 11n }) }),
    )
    expect(mocks.emit).toHaveBeenCalledWith(
      'chat:message:updated',
      expect.objectContaining({ id: 'card-1', updatedSeq: 11 }),
    )
  })
})
