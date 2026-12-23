import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  attachment: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
}))
const accessMock = vi.hoisted(() => ({ canAccessFile: vi.fn() }))
const activityMock = vi.hoisted(() => ({ logActivity: vi.fn() }))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../files/files.access.service', () => ({ canAccessFile: accessMock.canAccessFile }))
vi.mock('../../shared/lib/activity', () => ({ logActivity: activityMock.logActivity }))
vi.mock('../../shared/middleware/sign-avatars', () => ({
  withSignedAvatars: async <T>(value: T) => value,
}))

let server: http.Server
let base: string

beforeAll(async () => {
  const { opportunityAttachmentsRouter } = await import('./opportunity-attachments.router')
  const app = express()
  app.use(express.json())
  app.use('/opportunities/:id/attachments', (req, _res, next) => {
    ;(req as typeof req & { user?: { userId: string; role: string } }).user = {
      userId: 'user-1',
      role: 'BD',
    }
    next()
  })
  app.use('/opportunities/:id/attachments', opportunityAttachmentsRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  accessMock.canAccessFile.mockResolvedValue({ allowed: true })
  prismaMock.attachment.findUnique.mockResolvedValue({
    id: 'attachment-1',
    opportunityId: null,
    opportunity: null,
  })
  prismaMock.attachment.update.mockResolvedValue({
    id: 'attachment-1',
    fileName: 'brief.pdf',
  })
})

describe('opportunity attachments router', () => {
  it('links an accessible upload to the current opportunity', async () => {
    const response = await fetch(`${base}/opportunities/opportunity-1/attachments`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ attachmentId: 'attachment-1' }),
    })

    expect(response.status).toBe(200)
    expect(prismaMock.attachment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'attachment-1' },
        data: { opportunityId: 'opportunity-1' },
      }),
    )
  })

  it('rejects files attached to another active opportunity', async () => {
    prismaMock.attachment.findUnique.mockResolvedValue({
      id: 'attachment-1',
      opportunityId: 'opportunity-2',
      opportunity: { deletedAt: null },
    })

    const response = await fetch(`${base}/opportunities/opportunity-1/attachments`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ attachmentId: 'attachment-1' }),
    })

    expect(response.status).toBe(409)
    expect(prismaMock.attachment.update).not.toHaveBeenCalled()
  })
})
