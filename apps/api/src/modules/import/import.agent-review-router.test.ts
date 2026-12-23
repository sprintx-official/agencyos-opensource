import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import express from 'express'
import { createServer, type Server } from 'node:http'
import { once } from 'node:events'
const mocks = vi.hoisted(() => ({ findFirst: vi.fn(), updateMany: vi.fn(), access: vi.fn() }))
vi.mock('../../shared/lib/prisma', () => ({
  prisma: { message: { findFirst: mocks.findFirst, updateMany: mocks.updateMany } },
}))
vi.mock('./import.conversations-service', () => ({ getConversationWithAuth: mocks.access }))
vi.mock('../../shared/lib/logger', () => ({ logger: { error: vi.fn() } }))
import { importAgentReviewRouter } from './import.agent-review-router'
import { createAgentReview } from './import.agent-review'
import { errorHandler } from '../../shared/middleware/error-handler'

const id = '00000000-0000-4000-8000-000000000001'
const content = 'Build login. Client pays $50.'
const originalReview = createAgentReview(content, undefined, '')
let server: Server
let baseUrl: string

beforeAll(async () => {
  const app = express()
  app.use(express.json())
  app.use((req, _res, next) => {
    Object.assign(req, { user: { userId: id, role: req.header('x-test-role') ?? 'OWNER' } })
    next()
  })
  app.use(importAgentReviewRouter)
  app.use(errorHandler)
  server = createServer(app)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Missing test port')
  baseUrl = `http://127.0.0.1:${address.port}/messages/${id}/agent-review`
})
afterAll(async () => {
  server.closeAllConnections()
  await new Promise<void>((resolve) => server.close(() => resolve()))
})
beforeEach(() => {
  vi.clearAllMocks()
  mocks.findFirst.mockResolvedValue({
    id,
    content,
    conversationId: id,
    updatedAt: new Date(),
    metadata: { existing: 'preserved', agentReview: originalReview },
  })
  mocks.access.mockResolvedValue({ id })
  mocks.updateMany.mockResolvedValue({ count: 1 })
})
const payload = {
  approved: true,
  redactions: [{ start: 13, end: 29 }],
  contentDigest: originalReview.contentDigest,
}
const patch = (body: unknown, role = 'OWNER') =>
  fetch(baseUrl, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'x-test-role': role },
    body: JSON.stringify(body),
  })

describe('saved imported message review', () => {
  it('requires reviewer role and conversation access', async () => {
    expect((await patch(payload, 'BUILDER')).status).toBe(403)
    mocks.access.mockResolvedValue(null)
    expect((await patch(payload)).status).toBe(404)
    expect(mocks.updateMany).not.toHaveBeenCalled()
  })

  it('records the authenticated reviewer, preserves metadata and rejects stale saves', async () => {
    const response = await patch({ ...payload, reviewedById: 'forged-user' })
    expect(response.status).toBe(200)
    expect(mocks.updateMany.mock.calls[0][0].data.metadata).toMatchObject({
      existing: 'preserved',
      agentReview: { status: 'approved', reviewedById: id },
    })
    expect((await patch({ ...payload, contentDigest: '0'.repeat(32) })).status).toBe(409)
    mocks.updateMany.mockResolvedValue({ count: 0 })
    expect((await patch(payload)).status).toBe(409)
  })

  it('rejects out-of-bounds redactions and supports revoking a saved approval', async () => {
    expect((await patch({ ...payload, redactions: [{ start: 0, end: 999 }] })).status).toBe(400)
    expect((await patch({ ...payload, approved: false })).status).toBe(200)
    expect(mocks.updateMany.mock.calls[0][0].data.metadata.agentReview).toMatchObject({
      status: 'pending',
      reviewedById: null,
    })
  })
})
