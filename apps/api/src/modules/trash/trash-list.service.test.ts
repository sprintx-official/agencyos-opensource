import type { Prisma } from '@prisma/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  $transaction: vi.fn(),
  account: { findUniqueOrThrow: vi.fn(), update: vi.fn(() => 'account') },
  conversation: { update: vi.fn(), updateMany: vi.fn() },
  project: { updateMany: vi.fn() },
  deliverable: { updateMany: vi.fn() },
  task: { updateMany: vi.fn() },
  message: { updateMany: vi.fn() },
  accountContact: { updateMany: vi.fn() },
}))
const seq = vi.hoisted(() => ({ bumpUpdatedSeqWhere: vi.fn(() => 'bump') }))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock, prismaHard: {} }))
vi.mock('../chat-sync/seq', () => seq)

import { restoreEntity } from './trash-list.service'

describe('restoreEntity', () => {
  beforeEach(() => vi.resetAllMocks())

  it('re-stamps the messages an account restore brings back, before un-deleting them', async () => {
    const deletedAt = new Date('2026-11-01T00:00:00.000Z')
    prismaMock.account.findUniqueOrThrow.mockResolvedValue({ deletedAt })
    await restoreEntity('account', 'acc-1')
    const call = seq.bumpUpdatedSeqWhere.mock.calls[0] as unknown[]
    const where = call[1] as Prisma.Sql
    expect(call[0]).toBe(prismaMock)
    expect(where.values).toEqual(['acc-1', 'acc-1', deletedAt])
    expect(prismaMock.$transaction.mock.calls[0][0][0]).toBe('bump')
  })

  it('restoring a conversation re-stamps nothing', async () => {
    await restoreEntity('conversation', 'c1')
    expect(seq.bumpUpdatedSeqWhere).not.toHaveBeenCalled()
  })
})
