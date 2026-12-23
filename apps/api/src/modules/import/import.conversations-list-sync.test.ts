import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  conversationRead: { findMany: vi.fn() },
  projectMember: { findMany: vi.fn() },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))

import { conversationSyncFields } from './import.conversations-list-sync'

describe('conversationSyncFields', () => {
  beforeEach(() => vi.resetAllMocks())

  it('derives headSeq, my lastReadSeq and membership from either table', async () => {
    prismaMock.conversationRead.findMany.mockResolvedValue([
      { conversationId: 'c1', lastReadSeq: 7n },
    ])
    prismaMock.projectMember.findMany.mockResolvedValue([{ projectId: 'p2' }])
    const rows = [
      { id: 'c1', projectId: null, msgSeq: 12n, members: [{ userId: 'u1' }] },
      { id: 'c2', projectId: 'p2', msgSeq: 30n, members: [] },
      { id: 'c3', projectId: 'p3', msgSeq: 0n, members: [{ userId: 'u9' }] },
    ]
    expect(await conversationSyncFields(rows, 'u1')).toEqual(
      new Map([
        ['c1', { headSeq: 12, lastReadSeq: 7, isMember: true }],
        ['c2', { headSeq: 30, lastReadSeq: 0, isMember: true }],
        ['c3', { headSeq: 0, lastReadSeq: 0, isMember: false }],
      ]),
    )
    expect(prismaMock.projectMember.findMany).toHaveBeenCalledWith({
      where: { userId: 'u1', projectId: { in: ['p2', 'p3'] } },
      select: { projectId: true },
    })
  })

  it('skips the project member lookup when no row has a project', async () => {
    prismaMock.conversationRead.findMany.mockResolvedValue([])
    await conversationSyncFields([{ id: 'c1', projectId: null, msgSeq: 1n, members: [] }], 'u1')
    expect(prismaMock.projectMember.findMany).not.toHaveBeenCalled()
  })
})
