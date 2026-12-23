import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  list: vi.fn(),
  addReaction: vi.fn(),
  removeReaction: vi.fn(),
  mentionables: vi.fn(),
  validateContent: vi.fn(),
  sign: vi.fn(async <T>(value: T) => value),
}))

vi.mock('./opportunity-comments.service', () => ({
  createOpportunityComment: mocks.create,
  listOpportunityComments: mocks.list,
  addOpportunityCommentReaction: mocks.addReaction,
  removeOpportunityCommentReaction: mocks.removeReaction,
}))
vi.mock('./opportunity-comment-content', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./opportunity-comment-content')>()
  return {
    ...actual,
    listOpportunityCommentMentionables: mocks.mentionables,
    validateOpportunityCommentContent: mocks.validateContent,
  }
})
vi.mock('../../shared/middleware/sign-avatars', () => ({ withSignedAvatars: mocks.sign }))

let server: http.Server
let base: string

beforeAll(async () => {
  const { opportunityCommentsRouter } = await import('./opportunity-comments.router')
  const app = express()
  app.use(express.json())
  app.use('/opportunities/:id/comments', (req, _res, next) => {
    ;(req as typeof req & { user?: { userId: string; role: string } }).user = {
      userId: 'user-1',
      role: 'BD',
    }
    next()
  })
  app.use('/opportunities/:id/comments', opportunityCommentsRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.list.mockResolvedValue([])
  mocks.create.mockResolvedValue({ id: 'comment-1', content: 'Ready to send.' })
  mocks.addReaction.mockResolvedValue({ id: 'reaction-1', emoji: '👀' })
  mocks.removeReaction.mockResolvedValue(true)
  mocks.mentionables.mockResolvedValue([])
  mocks.validateContent.mockResolvedValue({ ok: true })
})

describe('opportunity comments router', () => {
  it('creates a trimmed rich comment for the authenticated user', async () => {
    const response = await fetch(`${base}/opportunities/opportunity-1/comments`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content: '  Ready to send.  ' }),
    })

    expect(response.status).toBe(201)
    expect(mocks.create).toHaveBeenCalledWith('opportunity-1', 'user-1', 'BD', 'Ready to send.', {
      mentions: { userIds: [], everyone: false, here: false },
      references: [],
      attachmentIds: [],
    })
  })

  it('rejects blank comments before persistence', async () => {
    const response = await fetch(`${base}/opportunities/opportunity-1/comments`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content: '   ' }),
    })

    expect(response.status).toBe(400)
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it('exposes mentionables and scoped reactions', async () => {
    const mentionables = await fetch(`${base}/opportunities/opportunity-1/comments/mentionables`)
    const reaction = await fetch(
      `${base}/opportunities/opportunity-1/comments/comment-1/reactions`,
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ emoji: '👀' }),
      },
    )

    expect(mentionables.status).toBe(200)
    expect(reaction.status).toBe(200)
    expect(mocks.mentionables).toHaveBeenCalledWith('opportunity-1')
    expect(mocks.addReaction).toHaveBeenCalledWith('opportunity-1', 'comment-1', 'user-1', '👀')
  })
})
