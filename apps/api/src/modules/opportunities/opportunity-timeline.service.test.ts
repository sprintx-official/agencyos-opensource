import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  opportunityComment: { findMany: vi.fn() },
  activityLog: { findMany: vi.fn() },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../project-chat/project-chat.references', () => ({
  hydrateReferences: vi.fn().mockResolvedValue([]),
}))

import { listOpportunityTimeline } from './opportunity-timeline.service'

beforeEach(() => {
  vi.clearAllMocks()
  prismaMock.opportunityComment.findMany.mockResolvedValue([])
  prismaMock.activityLog.findMany.mockResolvedValue([])
})

describe('listOpportunityTimeline', () => {
  it('returns newest mixed events with a stable continuation cursor', async () => {
    prismaMock.opportunityComment.findMany.mockResolvedValue([
      comment('comment-b', 10),
      comment('comment-a', 8),
    ])
    prismaMock.activityLog.findMany.mockResolvedValue([
      history('history-b', 9),
      history('history-a', 7),
    ])

    const page = await listOpportunityTimeline('opportunity-1', { filter: 'all', limit: 3 })

    expect(page.events.map((event) => event.id)).toEqual([
      'comment:comment-b',
      'history:history-b',
      'comment:comment-a',
    ])
    expect(page.nextCursor).toEqual(expect.any(String))
    expect(prismaMock.activityLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          entityType: 'OPPORTUNITY',
          entityId: 'opportunity-1',
        }),
      }),
    )
  })

  it('isolates comment and history filters at the database boundary', async () => {
    prismaMock.opportunityComment.findMany.mockResolvedValue([comment('comment-1', 10)])
    const comments = await listOpportunityTimeline('opportunity-1', {
      filter: 'comments',
      limit: 10,
    })

    expect(comments.events.map((event) => event.kind)).toEqual(['comment'])
    expect(prismaMock.activityLog.findMany).not.toHaveBeenCalled()

    vi.clearAllMocks()
    prismaMock.activityLog.findMany.mockResolvedValue([history('history-1', 10)])
    const historyPage = await listOpportunityTimeline('opportunity-1', {
      filter: 'history',
      limit: 10,
    })

    expect(historyPage.events.map((event) => event.kind)).toEqual(['history'])
    expect(prismaMock.opportunityComment.findMany).not.toHaveBeenCalled()
  })

  it('rejects malformed cursors', async () => {
    await expect(
      listOpportunityTimeline('opportunity-1', {
        filter: 'all',
        limit: 10,
        cursor: 'not-a-cursor',
      }),
    ).rejects.toThrow('Invalid timeline cursor')
  })
})

function comment(id: string, minute: number) {
  const createdAt = timestamp(minute)
  return {
    id,
    opportunityId: 'opportunity-1',
    authorId: 'user-1',
    content: id,
    metadata: {},
    createdAt,
    updatedAt: createdAt,
    deletedAt: null,
    author: user,
    reactions: [],
  }
}

function history(id: string, minute: number) {
  return {
    id,
    entityType: 'OPPORTUNITY',
    entityId: 'opportunity-1',
    userId: 'user-1',
    action: 'UPDATED',
    description: id,
    metadata: null,
    createdAt: timestamp(minute),
    user,
  }
}

function timestamp(minute: number) {
  return new Date(`2026-08-19T10:${String(minute).padStart(2, '0')}:00.000Z`)
}

const user = {
  id: 'user-1',
  firstName: 'Henry',
  lastName: 'Brooks',
  avatarUrl: null,
}
