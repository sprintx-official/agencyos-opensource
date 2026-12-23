import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const replaceChannelAvatar = vi.hoisted(() => vi.fn())
const checkConversationAccess = vi.hoisted(() => vi.fn())

vi.mock('./channels.avatar.service', () => ({
  replaceChannelAvatar,
  removeChannelAvatar: vi.fn(),
}))
vi.mock('./channels.service', () => ({}))
vi.mock('../../shared/lib/conversation-access', () => ({ checkConversationAccess }))

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const CHANNEL_ID = '22222222-2222-4222-8222-222222222222'
const CHANNEL = {
  id: CHANNEL_ID,
  type: 'CHANNEL',
  projectId: null,
  accountId: null,
  deletedAt: null,
}
let server: http.Server
let base: string
let memberToken: string
let clientToken: string

beforeAll(async () => {
  const { generateAccessToken } = await import('../../shared/lib/tokens')
  const { errorHandler } = await import('../../shared/middleware/error-handler')
  const { channelsRouter } = await import('./channels.router')
  memberToken = `Bearer ${generateAccessToken({ userId: 'u1', role: 'BUILDER' })}`
  clientToken = `Bearer ${generateAccessToken({ userId: 'c1', role: 'CLIENT' })}`
  const app = express()
  app.use('/channels', channelsRouter)
  app.use(errorHandler)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/channels`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  replaceChannelAvatar.mockReset()
  checkConversationAccess.mockReset()
  replaceChannelAvatar.mockResolvedValue({ id: CHANNEL_ID, avatarUrl: 'https://signed/a.png' })
})

function uploadPhoto(token: string) {
  const form = new FormData()
  form.append('avatar', new Blob([new Uint8Array(16)], { type: 'image/png' }), 'a.png')
  return fetch(`${base}/${CHANNEL_ID}/avatar`, {
    method: 'POST',
    headers: { authorization: token },
    body: form,
  })
}

describe('POST /channels/:id/avatar', () => {
  it('lets any channel member upload a photo', async () => {
    checkConversationAccess.mockResolvedValue({ ok: true, conversation: CHANNEL })

    const res = await uploadPhoto(memberToken)

    expect(res.status).toBe(200)
    expect(replaceChannelAvatar).toHaveBeenCalledWith(CHANNEL_ID, expect.anything())
  })

  it('refuses people outside the channel', async () => {
    checkConversationAccess.mockResolvedValue({
      ok: false,
      conversation: CHANNEL,
      reason: 'forbidden',
    })

    const res = await uploadPhoto(memberToken)

    expect(res.status).toBe(403)
    expect(replaceChannelAvatar).not.toHaveBeenCalled()
  })

  it('refuses client users', async () => {
    checkConversationAccess.mockResolvedValue({ ok: true, conversation: CHANNEL })

    const res = await uploadPhoto(clientToken)

    expect(res.status).toBe(403)
    expect(replaceChannelAvatar).not.toHaveBeenCalled()
  })
})
