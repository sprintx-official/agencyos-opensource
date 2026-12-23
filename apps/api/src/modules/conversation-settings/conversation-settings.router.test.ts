import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const serviceMock = vi.hoisted(() => ({
  getConversationSettings: vi.fn(),
  updateConversationSettings: vi.fn(),
}))

vi.mock('./conversation-settings.service', () => serviceMock)

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const USER_ID = '11111111-1111-1111-1111-111111111111'
const CONVERSATION_ID = '22222222-2222-2222-2222-222222222222'
let server: http.Server
let base: string
let generateAccessToken: typeof import('../../shared/lib/tokens').generateAccessToken

beforeAll(async () => {
  ;({ generateAccessToken } = await import('../../shared/lib/tokens'))
  const { conversationSettingsRouter } = await import('./conversation-settings.router')
  const app = express()
  app.use(express.json())
  app.use('/conversation-settings', conversationSettingsRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/conversation-settings`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  serviceMock.getConversationSettings.mockResolvedValue({
    recordHuddlesByDefault: false,
    canManage: false,
  })
  serviceMock.updateConversationSettings.mockResolvedValue({
    recordHuddlesByDefault: true,
    canManage: true,
  })
})

function token(role: string): string {
  return generateAccessToken({ userId: USER_ID, role })
}

async function request(method: string, body?: unknown, role = 'BUILDER') {
  return fetch(`${base}/${CONVERSATION_ID}`, {
    method,
    headers: {
      authorization: `Bearer ${token(role)}`,
      'content-type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

describe('conversation settings router', () => {
  it('returns settings for an accessible team member', async () => {
    const response = await request('GET')

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      data: { recordHuddlesByDefault: false, canManage: false },
    })
    expect(serviceMock.getConversationSettings).toHaveBeenCalledWith(
      CONVERSATION_ID,
      USER_ID,
      'BUILDER',
    )
  })

  it('updates an authorized recording default', async () => {
    const response = await request('PATCH', { recordHuddlesByDefault: true }, 'OWNER')

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      data: { recordHuddlesByDefault: true, canManage: true },
    })
    expect(serviceMock.updateConversationSettings).toHaveBeenCalledWith(
      CONVERSATION_ID,
      USER_ID,
      'OWNER',
      { recordHuddlesByDefault: true },
    )
  })

  it.each([{}, { recordHuddlesByDefault: 'yes' }, { recordHuddlesByDefault: true, extra: true }])(
    'rejects an invalid update payload',
    async (body) => {
      const response = await request('PATCH', body)

      expect(response.status).toBe(400)
      expect(serviceMock.updateConversationSettings).not.toHaveBeenCalled()
    },
  )

  it.each([403, 404])('maps a service status of %s to the response', async (status) => {
    serviceMock.getConversationSettings.mockRejectedValue(
      Object.assign(new Error('Settings unavailable'), { status }),
    )

    const response = await request('GET')

    expect(response.status).toBe(status)
    expect(await response.json()).toEqual({
      error: {
        code: status === 403 ? 'FORBIDDEN' : 'NOT_FOUND',
        message: 'Settings unavailable',
      },
    })
  })

  it('blocks clients before reading settings', async () => {
    const response = await request('GET', undefined, 'CLIENT')

    expect(response.status).toBe(403)
    expect(serviceMock.getConversationSettings).not.toHaveBeenCalled()
  })
})
