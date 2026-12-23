import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const access = vi.hoisted(() => vi.fn())
const advanceCursor = vi.hoisted(() => vi.fn())
const listCursorsFor = vi.hoisted(() => vi.fn())
const emitCursor = vi.hoisted(() => vi.fn())

vi.mock('../../shared/lib/conversation-access', () => ({ checkConversationAccess: access }))
vi.mock('../../shared/socket', () => ({ getIO: () => ({ io: true }) }))
vi.mock('./chat-cursors.service', () => ({
  advanceCursor,
  listCursorsFor,
  emitCursor,
}))

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const USER_ID = '11111111-1111-1111-1111-111111111111'
const CONVERSATION_ID = '22222222-2222-2222-2222-222222222222'
const CURSOR = { userId: 'u1', deliveredSeq: 4, readSeq: 4 }
let server: http.Server
let base: string
let generateAccessToken: typeof import('../../shared/lib/tokens').generateAccessToken

beforeAll(async () => {
  ;({ generateAccessToken } = await import('../../shared/lib/tokens'))
  const { chatCursorsRouter } = await import('./chat-cursors.router')
  const app = express()
  app.use(express.json())
  app.use('/conversations', chatCursorsRouter)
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
  advanceCursor.mockResolvedValue(CURSOR)
  listCursorsFor.mockResolvedValue({ members: ['u1', 'u2'], cursors: [] })
})

function call(path: string, body?: unknown) {
  const token = generateAccessToken({ userId: USER_ID, role: 'BUILDER' })
  return fetch(`${base}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

describe('chat cursor routes', () => {
  it('POST /:id/cursor advances and emits', async () => {
    const res = await call(`/${CONVERSATION_ID}/cursor`, { readSeq: 4 })
    const json = (await res.json()) as any
    expect(res.status).toBe(200)
    expect(json.data).toEqual(CURSOR)
    expect(advanceCursor).toHaveBeenCalledWith({
      userId: USER_ID,
      conversationId: CONVERSATION_ID,
      readSeq: 4,
    })
    expect(emitCursor).toHaveBeenCalledWith(expect.anything(), CONVERSATION_ID, CURSOR)
  })

  it('POST rejects an empty body', async () => {
    const res = await call(`/${CONVERSATION_ID}/cursor`, {})
    expect(res.status).toBe(400)
    expect(advanceCursor).not.toHaveBeenCalled()
  })

  it('POST returns null without emitting when nothing advanced', async () => {
    advanceCursor.mockResolvedValue(null)
    const res = await call(`/${CONVERSATION_ID}/cursor`, { deliveredSeq: 1 })
    expect(((await res.json()) as any).data).toBeNull()
    expect(emitCursor).not.toHaveBeenCalled()
  })

  it('GET /:id/cursors lists members and cursors', async () => {
    const res = await call(`/${CONVERSATION_ID}/cursors`)
    expect(((await res.json()) as any).data.members).toEqual(['u1', 'u2'])
  })
})
