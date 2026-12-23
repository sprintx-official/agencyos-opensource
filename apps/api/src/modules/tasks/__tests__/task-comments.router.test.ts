import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  taskComment: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
  },
  taskCommentReaction: {
    upsert: vi.fn(),
    deleteMany: vi.fn(),
  },
  task: { findUnique: vi.fn() },
}))

vi.mock('../../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../../../shared/middleware/sign-avatars', () => ({
  withSignedAvatars: async <T>(value: T) => value,
}))

const author = {
  id: 'user-1',
  firstName: 'Henry',
  lastName: 'Brooks',
  avatarUrl: null,
}

const comment = {
  id: 'comment-1',
  taskId: 'task-1',
  authorId: 'user-1',
  content: 'Confirmed on touch devices.',
  createdAt: new Date('2026-08-18T10:00:00.000Z'),
  updatedAt: new Date('2026-08-18T10:00:00.000Z'),
  deletedAt: null,
  author,
  reactions: [],
}

let server: http.Server
let base: string

beforeAll(async () => {
  const { taskCommentsRouter } = await import('../task-comments.router')
  const app = express()
  app.use(express.json())
  app.use('/tasks/:id/comments', (req, _res, next) => {
    ;(req as typeof req & { user?: { userId: string; role: string } }).user = {
      userId: 'user-1',
      role: 'BUILDER',
    }
    next()
  })
  app.use('/tasks/:id/comments', taskCommentsRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  prismaMock.taskComment.findMany.mockResolvedValue([comment])
  prismaMock.taskComment.findFirst.mockResolvedValue(comment)
  prismaMock.taskComment.create.mockResolvedValue(comment)
  prismaMock.taskCommentReaction.upsert.mockResolvedValue({
    id: 'reaction-1',
    commentId: 'comment-1',
    userId: 'user-1',
    emoji: '👀',
    createdAt: new Date('2026-08-18T10:01:00.000Z'),
    user: author,
  })
  prismaMock.taskCommentReaction.deleteMany.mockResolvedValue({ count: 1 })
  prismaMock.task.findUnique.mockResolvedValue(null)
})

describe('task comments router', () => {
  it('lists task comments in chronological order', async () => {
    const res = await fetch(`${base}/tasks/task-1/comments`)

    expect(res.status).toBe(200)
    const body = (await res.json()) as { data: Array<{ id: string }> }
    expect(body.data[0]?.id).toBe('comment-1')
    expect(prismaMock.taskComment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { taskId: 'task-1', deletedAt: null },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    )
  })

  it('creates a trimmed comment for the authenticated user', async () => {
    const res = await fetch(`${base}/tasks/task-1/comments`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content: '  Confirmed on touch devices.  ' }),
    })

    expect(res.status).toBe(201)
    const body = (await res.json()) as { data: { content: string } }
    expect(body.data.content).toBe('Confirmed on touch devices.')
    expect(prismaMock.taskComment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          taskId: 'task-1',
          authorId: 'user-1',
          content: 'Confirmed on touch devices.',
          metadata: {
            mentions: { userIds: [], everyone: false, here: false },
            references: [],
            attachmentIds: [],
          },
        },
      }),
    )
  })

  it('rejects a blank comment before writing', async () => {
    const res = await fetch(`${base}/tasks/task-1/comments`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content: '   ' }),
    })

    expect(res.status).toBe(400)
    expect(prismaMock.taskComment.create).not.toHaveBeenCalled()
  })

  it('adds a reaction only when the comment belongs to the task', async () => {
    const res = await fetch(`${base}/tasks/task-1/comments/comment-1/reactions`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ emoji: '👀' }),
    })

    expect(res.status).toBe(200)
    const body = (await res.json()) as { data: { emoji: string } }
    expect(body.data.emoji).toBe('👀')
    expect(prismaMock.taskComment.findFirst).toHaveBeenCalledWith({
      where: { id: 'comment-1', taskId: 'task-1', deletedAt: null },
      select: { id: true },
    })
  })

  it('returns not found when reacting to a comment from another task', async () => {
    prismaMock.taskComment.findFirst.mockResolvedValue(null)

    const res = await fetch(`${base}/tasks/task-1/comments/comment-2/reactions`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ emoji: '👀' }),
    })

    expect(res.status).toBe(404)
    expect(prismaMock.taskCommentReaction.upsert).not.toHaveBeenCalled()
  })

  it('removes only the current users matching reaction', async () => {
    const res = await fetch(
      `${base}/tasks/task-1/comments/comment-1/reactions/${encodeURIComponent('👀')}`,
      { method: 'DELETE' },
    )

    expect(res.status).toBe(204)
    expect(prismaMock.taskCommentReaction.deleteMany).toHaveBeenCalledWith({
      where: { commentId: 'comment-1', userId: 'user-1', emoji: '👀' },
    })
  })
})
