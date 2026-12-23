import { describe, expect, it, vi } from 'vitest'
import { getBootstrap } from './bootstrap.service'

describe('getBootstrap', () => {
  it('returns the newest main-timeline page chronologically with the current cursor', async () => {
    const oldest = { id: 'm1' }
    const middle = { id: 'm2' }
    const newest = { id: 'm3' }
    const findMany = vi.fn().mockResolvedValue([newest, middle, oldest])
    const findUnique = vi.fn().mockResolvedValue({ msgSeq: 47n })

    const page = await getBootstrap(
      { message: { findMany }, conversation: { findUnique } },
      'conversation-1',
      3,
    )

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          conversationId: 'conversation-1',
          deletedAt: null,
          AND: [{ OR: [{ parentMessageId: null }, { alsoSendToMain: true }] }],
        },
        orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
        take: 3,
      }),
    )
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 'conversation-1' },
      select: { msgSeq: true },
    })
    expect(findUnique.mock.invocationCallOrder[0]).toBeLessThan(
      findMany.mock.invocationCallOrder[0],
    )
    expect(page).toEqual({ rows: [oldest, middle, newest], cursor: 47 })
  })
})
