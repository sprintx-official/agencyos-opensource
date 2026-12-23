import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import express from 'express'
import { createServer, type Server } from 'node:http'
import { once } from 'node:events'
const mocks = vi.hoisted(() => ({ access: vi.fn(), list: vi.fn(), enqueue: vi.fn(), job: vi.fn() }))
vi.mock('./import.bulk-review-service', () => ({
  requireReviewAccess: mocks.access,
  listConversationReviews: mocks.list,
}))
vi.mock('./import.parse.service', () => ({
  enqueueImportParse: mocks.enqueue,
  ImportParseUnavailableError: class extends Error {},
  ImportReviewAlreadyQueuedError: class extends Error {},
}))
vi.mock('./import.parse.queue', () => ({ getImportReviewJob: mocks.job }))
vi.mock('../../shared/lib/logger', () => ({ logger: { error: vi.fn() } }))
import { importBulkReviewRouter } from './import.bulk-review-router'
const id = '00000000-0000-4000-8000-000000000001'
const other = '00000000-0000-4000-8000-000000000002'
let server: Server
let url: string
beforeAll(async () => {
  const app = express()
  app.use(express.json())
  app.use((req, _res, next) => {
    Object.assign(req, { user: { userId: id, role: req.header('x-role') ?? 'OWNER' } })
    next()
  })
  app.use(importBulkReviewRouter)
  server = createServer(app)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Missing port')
  url = `http://127.0.0.1:${address.port}/conversations/${id}/agent-review`
})
afterAll(async () => {
  server.closeAllConnections()
  await new Promise<void>((resolve) => server.close(() => resolve()))
})
beforeEach(() => {
  vi.resetAllMocks()
  mocks.access.mockResolvedValue(undefined)
  mocks.enqueue.mockResolvedValue({ jobId: id, status: 'PENDING' })
  mocks.list.mockResolvedValue({ messages: [], nextCursor: null })
  mocks.job.mockResolvedValue({
    state: 'completed',
    data: { kind: 'review', conversationId: id },
    output: { suggested: 2, failed: 1, skipped: 3, private: 'never return' },
  })
})
describe('bulk commercial review endpoints', () => {
  it('queues only authorized imported conversations using the authenticated requester', async () => {
    expect((await fetch(url, { method: 'POST', headers: { 'x-role': 'BUILDER' } })).status).toBe(
      403,
    )
    expect((await fetch(url, { method: 'POST' })).status).toBe(202)
    expect(mocks.enqueue).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'review', requestedById: id, conversationId: id }),
    )
    mocks.access.mockRejectedValue(new Error('Conversation unavailable'))
    expect((await fetch(url, { method: 'POST' })).status).toBe(404)
  })
  it('validates cursors and returns uncached authorized previews', async () => {
    expect((await fetch(url + '?cursor=invalid')).status).toBe(400)
    const response = await fetch(url)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({ data: { messages: [], nextCursor: null } })
  })
  it('does not reveal another conversation or parser job through polling', async () => {
    const response = await fetch(url + '/jobs/' + id)
    expect(await response.json()).toEqual({
      data: { jobId: id, status: 'COMPLETED', result: { suggested: 2, failed: 1, skipped: 3 } },
    })
    mocks.job.mockResolvedValue({ data: { kind: 'review', conversationId: other } })
    expect((await fetch(url + '/jobs/' + id)).status).toBe(404)
    mocks.job.mockResolvedValue({ data: { kind: 'parse', conversationId: id } })
    expect((await fetch(url + '/jobs/' + id)).status).toBe(404)
  })
})
