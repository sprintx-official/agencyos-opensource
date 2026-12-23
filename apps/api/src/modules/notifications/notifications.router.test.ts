import http from 'node:http'
import express, { type RequestHandler } from 'express'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  listNotifications: vi.fn(),
  markConversationRead: vi.fn(),
}))

vi.mock('../../shared/middleware/auth', () => ({
  authenticate: ((req, _res, next) => {
    ;(req as typeof req & { user: { userId: string; role: string } }).user = {
      userId: 'user-1',
      role: 'OWNER',
    }
    next()
  }) satisfies RequestHandler,
}))
vi.mock('../../shared/middleware/client-gate', () => ({
  clientGate: () => ((_req, _res, next) => next()) satisfies RequestHandler,
}))
vi.mock('../../shared/lib/logger', () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}))
vi.mock('./notifications.service', () => ({
  listNotifications: mocks.listNotifications,
  markAllRead: vi.fn(),
  markConversationRead: mocks.markConversationRead,
  markRead: vi.fn(),
}))
vi.mock('./push-subscribe.service', () => ({ subscribe: vi.fn(), unsubscribe: vi.fn() }))

import { notificationRouter } from './notifications.router'

let server: http.Server
let baseUrl: string

beforeAll(async () => {
  const app = express()
  app.use(express.json())
  app.use('/notifications', notificationRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Test server address unavailable')
  baseUrl = `http://127.0.0.1:${address.port}`
})

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.listNotifications.mockResolvedValue({ data: [], nextCursor: null, unreadCount: 0 })
})

describe('GET /notifications', () => {
  it.each(['', '?section=unknown'])('rejects an invalid pagination query %j', async (query) => {
    const response = await fetch(`${baseUrl}/notifications${query}`)

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } })
    expect(mocks.listNotifications).not.toHaveBeenCalled()
  })

  it('forwards the parsed page query to the service', async () => {
    const response = await fetch(`${baseUrl}/notifications?section=unread&type=MENTION&limit=50`)

    expect(response.status).toBe(200)
    expect(mocks.listNotifications).toHaveBeenCalledWith('user-1', {
      section: 'unread',
      type: 'MENTION',
      limit: 50,
    })
  })
})

describe('PATCH /notifications/conversations/:id/read', () => {
  it('passes throughSeq to the service', async () => {
    const res = await fetch(`${baseUrl}/notifications/conversations/c1/read`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ throughSeq: 41 }),
    })
    expect(res.status).toBe(200)
    expect(mocks.markConversationRead).toHaveBeenCalledWith('user-1', 'OWNER', 'c1', 41)
  })

  it('PATCH without a body still marks read', async () => {
    const res = await fetch(`${baseUrl}/notifications/conversations/c1/read`, { method: 'PATCH' })
    expect(res.status).toBe(200)
    expect(mocks.markConversationRead).toHaveBeenCalledWith('user-1', 'OWNER', 'c1', undefined)
  })

  it.each([0, -3, 1.5, '41'])('rejects throughSeq %j', async (throughSeq) => {
    const res = await fetch(`${baseUrl}/notifications/conversations/c1/read`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ throughSeq }),
    })
    expect(res.status).toBe(400)
    expect(mocks.markConversationRead).not.toHaveBeenCalled()
  })
})
