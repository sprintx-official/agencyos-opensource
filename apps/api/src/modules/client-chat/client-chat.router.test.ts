import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  projectMember: { findMany: vi.fn() },
  conversation: { findMany: vi.fn() },
  conversationRead: { findMany: vi.fn() },
  userPinnedConversation: { findMany: vi.fn() },
  message: { count: vi.fn().mockResolvedValue(0) },
  user: { findUnique: vi.fn() },
  clientChatContact: {
    findMany: vi.fn(),
    upsert: vi.fn(),
    deleteMany: vi.fn(),
  },
}))
const accessMock = vi.hoisted(() => ({ checkConversationAccess: vi.fn() }))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../../shared/lib/conversation-access', () => accessMock)
vi.mock('../../shared/lib/avatar', () => ({ signAllAvatars: vi.fn((value) => value) }))

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const CLIENT_ID = '11111111-1111-4111-8111-111111111111'
const TEAM_ID = '22222222-2222-4222-8222-222222222222'
let server: http.Server
let base: string
let generateAccessToken: typeof import('../../shared/lib/tokens').generateAccessToken

beforeAll(async () => {
  ;({ generateAccessToken } = await import('../../shared/lib/tokens'))
  const { clientChatRouter } = await import('./client-chat.router')
  const app = express()
  app.use(express.json())
  app.use('/client-chat', clientChatRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/client-chat`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  prismaMock.projectMember.findMany.mockResolvedValue([])
  prismaMock.conversationRead.findMany.mockResolvedValue([])
  prismaMock.userPinnedConversation.findMany.mockResolvedValue([])
})

function token(userId: string, role: string) {
  return generateAccessToken({ userId, role })
}

describe('client chat routes', () => {
  it('omits project chats and centrally denied conversations from the client list', async () => {
    prismaMock.conversation.findMany.mockResolvedValue([
      { id: 'channel-1', type: 'CHANNEL', members: [], messages: [] },
      { id: 'project-1', type: 'PROJECT_CHAT', members: [], messages: [] },
      { id: 'direct-1', type: 'DIRECT', members: [], messages: [] },
    ])
    accessMock.checkConversationAccess.mockImplementation(
      async (_userId: string, _role: string, conversationId: string) => ({
        ok: conversationId === 'channel-1',
        reason: 'forbidden',
      }),
    )

    const response = await fetch(`${base}/conversations`, {
      headers: { authorization: `Bearer ${token(CLIENT_ID, 'CLIENT')}` },
    })
    const body = (await response.json()) as { data: Array<{ id: string; type: string }> }

    expect(response.status).toBe(200)
    expect(body.data.map((item: { id: string }) => item.id)).toEqual(['channel-1'])
    expect(body.data.every((item: { type: string }) => item.type !== 'PROJECT_CHAT')).toBe(true)
  })

  it('allows owner or HR to grant an active team contact to a client', async () => {
    prismaMock.user.findUnique
      .mockResolvedValueOnce({ id: CLIENT_ID, role: 'CLIENT', status: 'ACTIVE', deletedAt: null })
      .mockResolvedValueOnce({ id: TEAM_ID, role: 'BUILDER', status: 'ACTIVE', deletedAt: null })
    prismaMock.clientChatContact.upsert.mockResolvedValue({
      clientUserId: CLIENT_ID,
      teamUserId: TEAM_ID,
    })

    const response = await fetch(`${base}/contacts`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token(TEAM_ID, 'OWNER')}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ clientUserId: CLIENT_ID, teamUserId: TEAM_ID }),
    })

    expect(response.status, await response.text()).toBe(201)
    expect(prismaMock.clientChatContact.upsert).toHaveBeenCalledOnce()
  })
})
