import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  attachment: {
    findMany: vi.fn(),
    update: vi.fn(),
    findUnique: vi.fn(),
  },
}))

const serviceMock = vi.hoisted(() => ({
  logTaskActivity: vi.fn(),
}))

const fileAccessMock = vi.hoisted(() => ({
  canAccessFile: vi.fn(),
}))

vi.mock('../../../shared/lib/prisma', () => ({
  prisma: prismaMock,
}))

vi.mock('../tasks.service', () => ({
  logTaskActivity: serviceMock.logTaskActivity,
}))

vi.mock('../../files/files.access.service', () => ({
  canAccessFile: fileAccessMock.canAccessFile,
}))

vi.mock('../../../shared/middleware/sign-avatars', () => ({
  withSignedAvatars: async <T>(value: T) => value,
}))

let server: http.Server
let base: string

beforeAll(async () => {
  const { attachmentsRouter } = await import('../attachments.router')
  const app = express()
  app.use(express.json())
  app.use('/tasks/:id/attachments', (req, _res, next) => {
    ;(req as typeof req & { user?: { userId: string; role: string } }).user = {
      userId: 'user-1',
      role: 'BUILDER',
    }
    next()
  })
  app.use('/tasks/:id/attachments', attachmentsRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  fileAccessMock.canAccessFile.mockResolvedValue({ allowed: false })
})

describe('attachments router access scoping', () => {
  it('rejects attaching a file the user cannot access', async () => {
    const res = await fetch(`${base}/tasks/task-1/attachments`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ attachmentId: 'attachment-1' }),
    })

    expect(res.status).toBe(403)
    expect(prismaMock.attachment.update).not.toHaveBeenCalled()
  })
})
