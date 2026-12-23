import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { assertChannelOwner } from './channels.access'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    conversation: { findFirst: vi.fn() },
  },
}))

const findFirst = vi.mocked(prisma.conversation.findFirst)

describe('assertChannelOwner', () => {
  beforeEach(() => vi.clearAllMocks())

  it('allows the channel creator', async () => {
    findFirst.mockResolvedValueOnce({ id: 'channel-1', createdById: 'creator-1' } as never)

    await expect(assertChannelOwner('creator-1', 'channel-1')).resolves.toBeUndefined()
  })

  it('rejects a non-creator', async () => {
    findFirst.mockResolvedValueOnce({ id: 'channel-1', createdById: 'creator-1' } as never)

    await expect(assertChannelOwner('other-user', 'channel-1')).rejects.toMatchObject({
      status: 403,
    })
  })

  it('returns not found for a missing or archived channel', async () => {
    findFirst.mockResolvedValueOnce(null)

    await expect(assertChannelOwner('creator-1', 'channel-1')).rejects.toMatchObject({
      status: 404,
    })
  })
})
