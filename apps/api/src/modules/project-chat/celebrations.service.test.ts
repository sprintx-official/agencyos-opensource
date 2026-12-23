import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  $transaction: vi.fn(),
  conversation: { findFirst: vi.fn() },
  message: { findFirst: vi.fn(), update: vi.fn(), create: vi.fn() },
}))
const seq = vi.hoisted(() => ({ bumpUpdatedSeq: vi.fn(), nextSeq: vi.fn() }))
const emit = vi.hoisted(() => vi.fn())

vi.mock('../../shared/lib/prisma', () => ({ prisma }))
vi.mock('../../shared/lib/logger', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}))
vi.mock('../../shared/lib/avatar', () => ({ signAllAvatars: vi.fn((value: unknown) => value) }))
vi.mock('../chat-sync/seq', () => seq)
vi.mock('../../shared/socket', () => ({ getIO: () => ({ to: () => ({ emit }) }) }))

import { postCelebration } from './celebrations.service'

describe('postCelebration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prisma.conversation.findFirst.mockResolvedValue({ id: 'c1', accountId: 'a1' })
    prisma.$transaction.mockImplementation((fn: (tx: typeof prisma) => unknown) => fn(prisma))
  })

  it('bumps the sync seq when a celebration is grouped into a recent one', async () => {
    prisma.message.findFirst.mockResolvedValue({
      id: 'm1',
      metadata: {
        kind: 'celebration',
        celebrationKind: 'deliverable_delivered',
        subjectName: 'Site',
      },
    })
    prisma.message.update.mockResolvedValue({
      id: 'm1',
      serverSeq: 3n,
      updatedSeq: 3n,
      metadata: {},
    })
    seq.bumpUpdatedSeq.mockResolvedValue(8n)

    await postCelebration({
      projectId: 'p1',
      kind: 'deliverable_delivered',
      actorId: 'u1',
      subjectId: 's2',
      subjectName: 'App',
    })

    expect(seq.bumpUpdatedSeq).toHaveBeenCalledWith(prisma, 'c1', 'm1')
    expect(emit).toHaveBeenCalledWith(
      'chat:message:updated',
      expect.objectContaining({ id: 'm1', updatedSeq: 8 }),
    )
  })
})
