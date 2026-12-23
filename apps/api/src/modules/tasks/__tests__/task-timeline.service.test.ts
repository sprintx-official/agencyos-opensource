import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  taskComment: { findMany: vi.fn() },
  activityLog: { findMany: vi.fn(), findFirst: vi.fn() },
  task: { findUnique: vi.fn() },
}))

vi.mock('../../../shared/lib/prisma', () => ({ prisma: prismaMock }))

import { listTaskTimeline } from '../task-timeline.service'

beforeEach(() => {
  vi.clearAllMocks()
  prismaMock.taskComment.findMany.mockResolvedValue([])
  prismaMock.activityLog.findMany.mockResolvedValue([])
  prismaMock.activityLog.findFirst.mockResolvedValue(null)
  prismaMock.task.findUnique.mockResolvedValue(null)
})

describe('listTaskTimeline', () => {
  it('returns exactly ten newest mixed events with a continuation cursor', async () => {
    prismaMock.taskComment.findMany.mockResolvedValue(
      Array.from({ length: 6 }, (_, index) => comment(`comment-${index}`, 20 - index)),
    )
    prismaMock.activityLog.findMany.mockResolvedValue(
      Array.from({ length: 7 }, (_, index) => history(`history-${index}`, 19 - index)),
    )

    const page = await listTaskTimeline('task-1', { filter: 'all', limit: 10 })

    expect(page.events).toHaveLength(10)
    expect(page.events.map((event) => event.occurredAt)).toEqual(
      [...page.events.map((event) => event.occurredAt)].sort().reverse(),
    )
    expect(page.nextCursor).toEqual(expect.any(String))
    expect(prismaMock.taskComment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 11 }),
    )
    expect(prismaMock.activityLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 11 }),
    )
  })

  it('uses a stable kind and id order when timestamps are equal', async () => {
    prismaMock.taskComment.findMany.mockResolvedValue([comment('z-comment', 10)])
    prismaMock.activityLog.findMany.mockResolvedValue([history('a-history', 10)])

    const page = await listTaskTimeline('task-1', { filter: 'all', limit: 10 })

    expect(page.events.map((event) => event.id)).toEqual(['history:a-history', 'comment:z-comment'])
  })

  it('isolates comment and history filters at the database boundary', async () => {
    prismaMock.taskComment.findMany.mockResolvedValue([comment('comment-1', 10)])
    const comments = await listTaskTimeline('task-1', { filter: 'comments', limit: 10 })

    expect(comments.events.map((event) => event.kind)).toEqual(['comment'])
    expect(prismaMock.activityLog.findMany).not.toHaveBeenCalled()

    vi.clearAllMocks()
    prismaMock.activityLog.findMany.mockResolvedValue([history('history-1', 10)])
    const historyPage = await listTaskTimeline('task-1', { filter: 'history', limit: 10 })

    expect(historyPage.events.map((event) => event.kind)).toEqual(['history'])
    expect(prismaMock.taskComment.findMany).not.toHaveBeenCalled()
  })

  it('continues before the last event without repeating equal-time rows', async () => {
    prismaMock.taskComment.findMany.mockResolvedValue([
      comment('comment-b', 10),
      comment('comment-a', 10),
    ])
    prismaMock.activityLog.findMany.mockResolvedValue([
      history('history-b', 10),
      history('history-a', 10),
    ])
    const first = await listTaskTimeline('task-1', { filter: 'all', limit: 3 })

    prismaMock.taskComment.findMany.mockResolvedValue([comment('comment-a', 10)])
    prismaMock.activityLog.findMany.mockResolvedValue([])
    const second = await listTaskTimeline('task-1', {
      filter: 'all',
      limit: 3,
      cursor: first.nextCursor!,
    })

    expect(first.events.map((event) => event.id)).toEqual([
      'history:history-b',
      'history:history-a',
      'comment:comment-b',
    ])
    expect(second.events.map((event) => event.id)).toEqual(['comment:comment-a'])
    expect(prismaMock.taskComment.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ OR: expect.any(Array) }),
      }),
    )
  })

  it('rejects invalid cursors', async () => {
    await expect(
      listTaskTimeline('task-1', { filter: 'all', limit: 10, cursor: 'not-a-cursor' }),
    ).rejects.toThrow('Invalid timeline cursor')
  })

  it('derives the creator event when the task has no creation log', async () => {
    prismaMock.task.findUnique.mockResolvedValue({
      id: 'task-1',
      assignedById: 'user-1',
      createdAt: timestamp(5),
      assignedBy: user,
    })

    const page = await listTaskTimeline('task-1', { filter: 'history', limit: 10 })

    expect(page.events).toEqual([
      expect.objectContaining({
        id: 'history:task-created:task-1',
        kind: 'history',
        history: expect.objectContaining({
          action: 'CREATED',
          description: 'created this task',
          user,
        }),
      }),
    ])
  })
})

function comment(id: string, minute: number) {
  const createdAt = timestamp(minute)
  return {
    id,
    taskId: 'task-1',
    authorId: 'user-1',
    content: id,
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
    entityType: 'TASK',
    entityId: 'task-1',
    userId: 'user-1',
    action: 'UPDATED',
    description: id,
    metadata: null,
    createdAt: timestamp(minute),
    user,
  }
}

function timestamp(minute: number) {
  return new Date(`2026-08-18T10:${String(minute).padStart(2, '0')}:00.000Z`)
}

const user = {
  id: 'user-1',
  firstName: 'Henry',
  lastName: 'Brooks',
  avatarUrl: null,
}
