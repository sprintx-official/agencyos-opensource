import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
  const prismaMock: Record<string, unknown> = {
    $queryRaw: vi.fn(),
    message: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  }
  prismaMock.$transaction = vi.fn(async (fn: (tx: unknown) => unknown) => fn(prismaMock))
  return { prismaMock, nextSeq: vi.fn(), emit: vi.fn() }
})

vi.mock('../../shared/lib/prisma', () => ({ prisma: mocks.prismaMock }))
vi.mock('../chat-sync/seq', () => ({ nextSeq: mocks.nextSeq }))
vi.mock('../../shared/socket/index', () => ({
  getIO: vi.fn(() => ({ to: vi.fn(() => ({ emit: mocks.emit })) })),
}))
vi.mock('../../shared/socket/conversation-message-shared', () => ({ MESSAGE_INCLUDE: {} }))
vi.mock('../../shared/socket/conversation-message-create', () => ({
  toSeqNumber: (v: bigint | null) => (v == null ? null : Number(v)),
  signMessageWithSeq: vi.fn(async (m: Record<string, unknown>) => ({
    ...m,
    updatedSeq: Number(m.updatedSeq),
  })),
}))
vi.mock('./calls.huddle-state', () => ({ ensureHuddleStartedMessage: vi.fn() }))
vi.mock('./calls.livekit-client', () => ({ isParticipantInRoom: vi.fn() }))
vi.mock('./calls.service', () => ({ openHuddleSession: vi.fn() }))
vi.mock('../../shared/lib/avatar', () => ({ signAllAvatars: vi.fn(async (v: unknown) => v) }))
vi.mock('../../shared/lib/logger', () => ({
  logger: { debug: vi.fn(), error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}))

import { prisma } from '../../shared/lib/prisma'
import { updateHuddleStartedMessage } from './calls.recording-shared'

describe('updateHuddleStartedMessage', () => {
  beforeEach(() => vi.resetAllMocks())

  it('locks the chat before the card and stamps updatedSeq when recording metadata is merged', async () => {
    vi.mocked(prisma.$transaction).mockImplementation((async (fn: (tx: unknown) => unknown) =>
      fn(mocks.prismaMock)) as never)
    vi.mocked(prisma.message.findFirst).mockResolvedValue({ id: 'card-1' } as never)
    vi.mocked(prisma.message.findUnique).mockResolvedValue({
      id: 'card-1',
      conversationId: 'conv-1',
      metadata: { recording: { status: 'PROCESSING_LIVE' } },
    } as never)
    vi.mocked(prisma.message.update).mockImplementation((async (args: {
      data: { updatedSeq: bigint }
    }) => ({ id: 'card-1', updatedSeq: args.data.updatedSeq })) as never)
    mocks.nextSeq.mockResolvedValue(12n)
    await updateHuddleStartedMessage('conv-1', 'h1', { recording: { status: 'READY' } })
    expect(mocks.nextSeq).toHaveBeenCalledWith(mocks.prismaMock, 'conv-1')
    expect(mocks.nextSeq.mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(prisma.$queryRaw).mock.invocationCallOrder[0],
    )
    expect(mocks.emit).toHaveBeenCalledWith(
      'chat:message:updated',
      expect.objectContaining({ id: 'card-1', updatedSeq: 12 }),
    )
  })
})
