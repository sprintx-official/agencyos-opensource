import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

const uploadChatAttachment = vi.hoisted(() => vi.fn())

vi.mock('../../shared/lib/chat-upload', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../shared/lib/chat-upload')>()),
  uploadChatAttachment,
}))
vi.mock('./channels.service', () => ({}))
vi.mock('../../shared/lib/conversation-access', () => ({
  checkConversationAccess: vi
    .fn()
    .mockResolvedValue({ ok: true, conversation: { type: 'CHANNEL' } }),
}))

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const CHANNEL_ID = '22222222-2222-4222-8222-222222222222'
let server: http.Server
let base: string
let authHeader: string

beforeAll(async () => {
  const { generateAccessToken } = await import('../../shared/lib/tokens')
  const { errorHandler } = await import('../../shared/middleware/error-handler')
  const { channelsRouter } = await import('./channels.router')
  authHeader = `Bearer ${generateAccessToken({ userId: 'u1', role: 'BUILDER' })}`
  uploadChatAttachment.mockImplementation(async ({ size }: { size: number }) => ({ size }))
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

function uploadZip(megabytes: number) {
  const form = new FormData()
  form.append(
    'file',
    new Blob([new Uint8Array(megabytes * 1024 * 1024)], { type: 'application/zip' }),
    'archive.zip',
  )
  return fetch(`${base}/${CHANNEL_ID}/upload`, {
    method: 'POST',
    headers: { authorization: authHeader },
    body: form,
  })
}

describe('POST /channels/:id/upload size limit', () => {
  it.each([60, 90])('accepts a %i MB zip', async (mb) => {
    const res = await uploadZip(mb)
    expect(res.status).toBe(200)
    expect(((await res.json()) as { data: { size: number } }).data.size).toBe(mb * 1024 * 1024)
  })

  it('rejects a file over 100 MB with 413 FILE_TOO_LARGE', async () => {
    const res = await uploadZip(101)
    expect(res.status).toBe(413)
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('FILE_TOO_LARGE')
  })
})
