import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../../shared/middleware/auth'

const serviceMock = vi.hoisted(() => ({
  initiate: vi.fn(),
  signPart: vi.fn(),
  complete: vi.fn(),
  abort: vi.fn(),
}))

vi.mock('./import-attachment-upload.service', () => ({
  ImportAttachmentUploadError: class ImportAttachmentUploadError extends Error {
    constructor(
      public code: string,
      message: string,
    ) {
      super(message)
      this.name = 'ImportAttachmentUploadError'
    }
  },
  initiateImportAttachmentUpload: serviceMock.initiate,
  signImportAttachmentUploadPart: serviceMock.signPart,
  completeImportAttachmentUpload: serviceMock.complete,
  abortImportAttachmentUpload: serviceMock.abort,
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: { error: vi.fn() },
}))

let server: http.Server
let baseUrl: string
let role = 'OWNER'
const messageId = '11111111-1111-4111-8111-111111111111'

beforeAll(async () => {
  const { importAttachmentUploadRouter } = await import('./import-attachment-upload.router')
  const app = express()
  app.use(express.json())
  app.use((req: AuthRequest, _res, next) => {
    req.user = { userId: 'user-1', role }
    next()
  })
  app.use('/uploads/import-attachments/uploads', importAttachmentUploadRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const port = (server.address() as AddressInfo).port
  baseUrl = `http://127.0.0.1:${port}/uploads/import-attachments/uploads`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.resetAllMocks()
  role = 'OWNER'
})

async function request(path: string, body: unknown) {
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

describe('import attachment multipart router', () => {
  it('initiates a validated upload', async () => {
    serviceMock.initiate.mockResolvedValue({
      uploadId: 'upload-1',
      storageKey: `attachments/imported/${messageId}/user-1/file.zip`,
      partSize: 64 * 1024 * 1024,
    })

    const response = await request('', {
      messageId,
      fileName: 'archive.zip',
      mimeType: 'application/zip',
      fileSize: 50 * 1024 * 1024 * 1024,
    })

    expect(response.status).toBe(201)
    expect(serviceMock.initiate).toHaveBeenCalledWith(
      messageId,
      {
        fileName: 'archive.zip',
        mimeType: 'application/zip',
        fileSize: 50 * 1024 * 1024 * 1024,
      },
      { userId: 'user-1', role: 'OWNER' },
    )
  })

  it('rejects oversized initiation before calling the service', async () => {
    const response = await request('', {
      messageId,
      fileName: 'archive.zip',
      mimeType: 'application/zip',
      fileSize: 50 * 1024 * 1024 * 1024 + 1,
    })

    expect(response.status).toBe(400)
    expect(serviceMock.initiate).not.toHaveBeenCalled()
  })

  it('signs, completes, and aborts upload operations', async () => {
    const identity = {
      messageId,
      uploadId: 'upload-1',
      storageKey: `attachments/imported/${messageId}/user-1/file.zip`,
    }
    serviceMock.signPart.mockResolvedValue({ url: 'https://r2.test/part' })
    serviceMock.complete.mockResolvedValue({ id: 'attachment-1' })

    expect((await request('/part-url', { ...identity, partNumber: 1 })).status).toBe(200)
    expect(
      (
        await request('/complete', {
          ...identity,
          fileName: 'archive.zip',
          mimeType: 'application/zip',
          fileSize: 1024,
          parts: [{ partNumber: 1, etag: '"etag-1"' }],
        })
      ).status,
    ).toBe(200)
    expect((await request('/abort', identity)).status).toBe(204)
  })

  it('blocks client users and maps typed storage errors', async () => {
    role = 'CLIENT'
    expect(
      (
        await request('', {
          messageId,
          fileName: 'archive.zip',
          mimeType: 'application/zip',
          fileSize: 1024,
        })
      ).status,
    ).toBe(403)

    role = 'OWNER'
    const { ImportAttachmentUploadError } = await import('./import-attachment-upload.service')
    serviceMock.initiate.mockRejectedValue(
      new ImportAttachmentUploadError('STORAGE_ERROR', 'Storage unavailable'),
    )
    expect(
      (
        await request('', {
          messageId,
          fileName: 'archive.zip',
          mimeType: 'application/zip',
          fileSize: 1024,
        })
      ).status,
    ).toBe(502)
  })
})
