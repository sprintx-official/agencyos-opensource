import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => {
  const mock: Record<string, unknown> = {
    message: { findFirst: vi.fn(), update: vi.fn() },
    conversation: { update: vi.fn() },
  }
  mock.$transaction = vi.fn(async (fn: (tx: unknown) => unknown) => fn(mock))
  return mock as {
    $transaction: ReturnType<typeof vi.fn>
    message: { findFirst: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> }
    conversation: { update: ReturnType<typeof vi.fn> }
  }
})
const seq = vi.hoisted(() => ({ bumpUpdatedSeq: vi.fn() }))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../chat-sync/seq', () => seq)
vi.mock('../../shared/lib/avatar', () => ({ signAllAvatars: vi.fn(async (v: unknown) => v) }))
vi.mock('../uploads/uploads.file-size', () => ({ projectAttachmentFileSize: vi.fn() }))

import { softDeleteMessage } from './import.conversations-service'
import { updateImportedMessage } from './import.message-service'

describe('imported message writes', () => {
  beforeEach(() => vi.resetAllMocks())

  it('an imported edit bumps the sync seq', async () => {
    prismaMock.message.findFirst.mockResolvedValue({
      id: 'm1',
      conversationId: 'c9',
      updatedAt: new Date('2026-11-29T09:00:00.000Z'),
      metadata: {},
      conversation: { type: 'IMPORTED' },
    })
    prismaMock.message.update.mockResolvedValue({ id: 'm1', updatedSeq: 2n })
    seq.bumpUpdatedSeq.mockResolvedValue(6n)
    await expect(updateImportedMessage('m1', 'u1', { content: 'fixed' })).resolves.toEqual({
      data: expect.objectContaining({ id: 'm1', updatedSeq: 6n }),
    })
    expect(seq.bumpUpdatedSeq).toHaveBeenCalledWith(prismaMock, 'c9', 'm1')
  })

  it('a stale imported edit still reports STALE_MESSAGE and bumps nothing', async () => {
    prismaMock.message.findFirst.mockResolvedValue({
      id: 'm1',
      conversationId: 'c9',
      updatedAt: new Date(),
      metadata: {},
      conversation: { type: 'IMPORTED' },
    })
    prismaMock.message.update.mockRejectedValue(
      Object.assign(new Error('stale'), { code: 'P2025' }),
    )
    await expect(updateImportedMessage('m1', 'u1', { content: 'fixed' })).resolves.toEqual({
      error: 'STALE_MESSAGE',
    })
    expect(seq.bumpUpdatedSeq).not.toHaveBeenCalled()
  })

  it('an imported delete bumps the sync seq', async () => {
    await softDeleteMessage('m1', 'c9')
    expect(seq.bumpUpdatedSeq).toHaveBeenCalledWith(prismaMock, 'c9', 'm1')
  })
})
