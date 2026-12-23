import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const access = vi.hoisted(() => vi.fn())
const listUnreadThreads = vi.hoisted(() => vi.fn())
const getMessageContext = vi.hoisted(() => vi.fn())

vi.mock('../../shared/lib/conversation-access', () => ({ checkConversationAccess: access }))
vi.mock('../../shared/lib/thread-reads', () => ({ listUnreadThreads, getMessageContext }))

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const USER_ID = '11111111-1111-1111-1111-111111111111'
const CONVERSATION_ID = '22222222-2222-2222-2222-222222222222'
const PARENT_ID = '33333333-3333-3333-3333-333333333333'
let server: http.Server
let base: string
let generateAccessToken: typeof import('../../shared/lib/tokens').generateAccessToken

beforeAll(async () => {
  ;({ generateAccessToken } = await import('../../shared/lib/tokens'))
  const { chatDeltaRouter } = await import('./delta.router')
  const app = express()
  app.use(express.json())
  app.use('/conversations', chatDeltaRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/conversations`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  access.mockResolvedValue({ ok: true, conversation: { id: CONVERSATION_ID } })
  listUnreadThreads.mockResolvedValue({ replyCount: 1, threadCount: 1, threads: [] })
  getMessageContext.mockResolvedValue({ before: [], parent: { id: PARENT_ID }, after: [] })
})

function token(): string {
  return generateAccessToken({ userId: USER_ID, role: 'BUILDER' })
}

async function request(path: string) {
  return fetch(`${base}${path}`, {
    headers: { authorization: `Bearer ${token()}` },
  })
}

describe('thread navigation routes', () => {
  it('returns unread thread summaries for an accessible conversation', async () => {
    const response = await request(`/${CONVERSATION_ID}/threads/unread`)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ replyCount: 1, threadCount: 1, threads: [] })
  })

  it('returns a bounded context for an old thread parent', async () => {
    const response = await request(`/${CONVERSATION_ID}/messages/${PARENT_ID}/context`)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      before: [],
      parent: { id: PARENT_ID },
      after: [],
    })
  })
})
