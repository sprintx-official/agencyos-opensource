import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const serviceMock = vi.hoisted(() => ({
  createChannel: vi.fn(),
  renameChannel: vi.fn(),
  archiveChannel: vi.fn(),
  addMembers: vi.fn(),
  removeMember: vi.fn(),
  getChannel: vi.fn(),
}))
const accessMock = vi.hoisted(() => ({ assertChannelOwner: vi.fn() }))
const conversationAccessMock = vi.hoisted(() => ({ checkConversationAccess: vi.fn() }))
const registeredMessageRoutes = vi.hoisted(() => [] as unknown[])

vi.mock('./channels.service', () => ({ ...serviceMock, getChannelMembersWithPresence: vi.fn() }))
vi.mock('./channels.access', () => accessMock)
vi.mock('../../shared/lib/conversation-access', () => conversationAccessMock)
vi.mock('../../shared/lib/conversation-message-routes', () => ({
  registerConversationMessageRoutes: (_router: unknown, opts: unknown) =>
    registeredMessageRoutes.push(opts),
}))

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const USER_ID = '11111111-1111-1111-1111-111111111111'
const CHANNEL_ID = '22222222-2222-4222-8222-222222222222'
const MEMBER_ID = '550e8400-e29b-41d4-a716-446655440000'
let server: http.Server
let base: string
let generateAccessToken: typeof import('../../shared/lib/tokens').generateAccessToken

beforeAll(async () => {
  ;({ generateAccessToken } = await import('../../shared/lib/tokens'))
  const { channelsRouter } = await import('./channels.router')
  const app = express()
  app.use(express.json())
  app.use('/channels', channelsRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/channels`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  serviceMock.createChannel.mockResolvedValue({ id: CHANNEL_ID })
})

function token(role: string): string {
  return generateAccessToken({ userId: USER_ID, role })
}

async function request(method: string, path: string, role: string, body?: unknown) {
  return fetch(`${base}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token(role)}`,
      'content-type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

const managementCases = [
  {
    method: 'PATCH',
    path: `/${CHANNEL_ID}`,
    body: { name: 'renamed' },
    mutation: serviceMock.renameChannel,
  },
  {
    method: 'DELETE',
    path: `/${CHANNEL_ID}`,
    mutation: serviceMock.archiveChannel,
  },
  {
    method: 'POST',
    path: `/${CHANNEL_ID}/members`,
    body: { memberIds: [MEMBER_ID] },
    mutation: serviceMock.addMembers,
  },
  {
    method: 'DELETE',
    path: `/${CHANNEL_ID}/members/${MEMBER_ID}`,
    mutation: serviceMock.removeMember,
  },
]

describe('channel route permissions', () => {
  it.each(['OWNER', 'BD', 'BUILDER', 'TEAM_LEAD', 'HR'])(
    'allows %s to create a channel',
    async (role) => {
      const response = await request('POST', '/', role, {
        name: `${role} channel`,
        memberIds: [],
      })

      expect(response.status).toBe(201)
    },
  )

  it('blocks clients from creating a channel', async () => {
    const response = await request('POST', '/', 'CLIENT', {
      name: 'Client channel',
      memberIds: [],
    })

    expect(response.status).toBe(403)
    expect(serviceMock.createChannel).not.toHaveBeenCalled()
  })

  it('blocks clients from reading a channel', async () => {
    const response = await request('GET', `/${CHANNEL_ID}`, 'CLIENT')

    expect(response.status).toBe(403)
    expect(conversationAccessMock.checkConversationAccess).not.toHaveBeenCalled()
  })

  it('allows a member to read a channel', async () => {
    conversationAccessMock.checkConversationAccess.mockResolvedValue({
      ok: true,
      conversation: { type: 'CHANNEL' },
    })
    serviceMock.getChannel.mockResolvedValue({ id: CHANNEL_ID, type: 'CHANNEL' })

    const response = await request('GET', `/${CHANNEL_ID}`, 'BUILDER')

    expect(response.status).toBe(200)
    expect(conversationAccessMock.checkConversationAccess).toHaveBeenCalledWith(
      USER_ID,
      'BUILDER',
      CHANNEL_ID,
      'read',
    )
  })

  it('blocks non-creators before every management mutation', async () => {
    accessMock.assertChannelOwner.mockRejectedValue(
      Object.assign(new Error('Channel owner only'), { status: 403 }),
    )

    for (const route of managementCases) {
      const response = await request(route.method, route.path, 'OWNER', route.body)
      expect(response.status).toBe(403)
      expect(route.mutation).not.toHaveBeenCalled()
    }
  })

  it('returns not found when ownership cannot resolve a channel', async () => {
    accessMock.assertChannelOwner.mockRejectedValue(
      Object.assign(new Error('Channel not found'), { status: 404 }),
    )

    const response = await request('PATCH', `/${CHANNEL_ID}`, 'BUILDER', {
      name: 'renamed',
    })

    expect(response.status).toBe(404)
    expect(serviceMock.renameChannel).not.toHaveBeenCalled()
  })

  it('checks creator ownership before every management mutation', async () => {
    for (const route of managementCases) {
      vi.clearAllMocks()
      accessMock.assertChannelOwner.mockResolvedValue(undefined)

      const response = await request(route.method, route.path, 'BUILDER', route.body)

      expect(response.status).toBe(200)
      expect(accessMock.assertChannelOwner).toHaveBeenCalledWith(USER_ID, CHANNEL_ID)
      expect(route.mutation).toHaveBeenCalledOnce()
    }
  })
})

describe('channel message routes', () => {
  it('hydrate task and blocker references like DM and project chat pages', () => {
    expect(registeredMessageRoutes).toContainEqual(
      expect.objectContaining({ noun: 'channel', withReferences: true }),
    )
  })
})
