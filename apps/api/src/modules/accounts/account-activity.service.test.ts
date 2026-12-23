import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import {
  touchAccountActivity,
  touchAccountActivityForConversation,
  touchAccountActivityForProject,
} from './account-activity.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    account: { updateMany: vi.fn() },
    project: { findUnique: vi.fn() },
  },
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}))

describe('touchAccountActivity', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('advances lastActivityAt only when the new timestamp is newer', async () => {
    vi.mocked(prisma.account.updateMany).mockResolvedValue({ count: 1 } as never)
    const at = new Date('2026-09-03T10:00:00Z')

    await touchAccountActivity('account-1', at)

    expect(prisma.account.updateMany).toHaveBeenCalledWith({
      where: { id: 'account-1', lastActivityAt: { lt: at } },
      data: { lastActivityAt: at },
    })
  })

  it('does nothing when no account id is given', async () => {
    await touchAccountActivity(null)
    expect(prisma.account.updateMany).not.toHaveBeenCalled()
  })

  it('never throws when the update fails', async () => {
    vi.mocked(prisma.account.updateMany).mockRejectedValue(new Error('db down') as never)
    await expect(touchAccountActivity('account-1')).resolves.toBeUndefined()
  })

  it('resolves a project to its account before touching', async () => {
    vi.mocked(prisma.project.findUnique).mockResolvedValue({ accountId: 'account-9' } as never)
    vi.mocked(prisma.account.updateMany).mockResolvedValue({ count: 1 } as never)

    await touchAccountActivityForProject('project-1')

    expect(prisma.project.findUnique).toHaveBeenCalledWith({
      where: { id: 'project-1' },
      select: { accountId: true },
    })
    expect(prisma.account.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: 'account-9' }) }),
    )
  })

  it('skips the touch when the project has no account', async () => {
    vi.mocked(prisma.project.findUnique).mockResolvedValue({ accountId: null } as never)

    await touchAccountActivityForProject('project-1')

    expect(prisma.account.updateMany).not.toHaveBeenCalled()
  })
})

describe('touchAccountActivityForConversation', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('prefers the conversation account over its project', async () => {
    vi.mocked(prisma.account.updateMany).mockResolvedValue({ count: 1 } as never)

    await touchAccountActivityForConversation({ accountId: 'account-1', projectId: 'project-1' })

    expect(prisma.project.findUnique).not.toHaveBeenCalled()
    expect(prisma.account.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: 'account-1' }) }),
    )
  })

  it('falls back to the project account for internal project chats', async () => {
    vi.mocked(prisma.project.findUnique).mockResolvedValue({ accountId: 'account-2' } as never)
    vi.mocked(prisma.account.updateMany).mockResolvedValue({ count: 1 } as never)

    await touchAccountActivityForConversation({ accountId: null, projectId: 'project-1' })

    expect(prisma.account.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: 'account-2' }) }),
    )
  })

  it('does nothing for a conversation with neither', async () => {
    await touchAccountActivityForConversation({ accountId: null, projectId: null })
    expect(prisma.account.updateMany).not.toHaveBeenCalled()
  })
})
