import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

const checkProjectAccess = vi.hoisted(() => vi.fn())
const listThreadReplies = vi.hoisted(() => vi.fn())

vi.mock('../../shared/access/project-access', () => ({ checkProjectAccess }))
vi.mock('../../shared/lib/conversation-messages', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../shared/lib/conversation-messages')>()),
  listThreadReplies,
}))
vi.mock('./project-chat.service', () => ({
  findProjectChatConversationId: vi.fn().mockResolvedValue('conv-1'),
  getProjectUploadScope: vi.fn(),
}))
vi.mock('./project-chat.ensure-service', () => ({}))
vi.mock('./project-chat.members', () => ({}))

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const PROJECT_ID = '33333333-3333-4333-8333-333333333333'
const MESSAGE_ID = '44444444-4444-4444-8444-444444444444'
let server: http.Server
let base: string
let authHeader: string

beforeAll(async () => {
  const { generateAccessToken } = await import('../../shared/lib/tokens')
  const { errorHandler } = await import('../../shared/middleware/error-handler')
  const { projectChatRouter } = await import('./project-chat.router')
  authHeader = `Bearer ${generateAccessToken({ userId: 'u1', role: 'BUILDER' })}`
  checkProjectAccess.mockResolvedValue(true)
  listThreadReplies.mockResolvedValue({ data: [], firstUnreadReplyId: null })
  const app = express()
  app.use('/projects/:id/chat', projectChatRouter)
  app.use(errorHandler)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/projects`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

describe('GET /projects/:id/chat/messages/:messageId/thread', () => {
  it('keeps the project id through param validation for the access check', async () => {
    const res = await fetch(`${base}/${PROJECT_ID}/chat/messages/${MESSAGE_ID}/thread`, {
      headers: { authorization: authHeader },
    })
    expect(res.status).toBe(200)
    expect(checkProjectAccess).toHaveBeenCalledWith('u1', 'BUILDER', PROJECT_ID)
    expect(listThreadReplies).toHaveBeenCalledWith(
      'conv-1',
      MESSAGE_ID,
      { userId: 'u1', role: 'BUILDER' },
      { withReferences: true },
    )
  })
})
