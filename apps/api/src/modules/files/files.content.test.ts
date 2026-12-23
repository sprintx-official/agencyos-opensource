import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const fileAccessMock = vi.hoisted(() => ({
  canAccessFile: vi.fn(),
}))

const fileServiceMock = vi.hoisted(() => ({
  getFileForDownload: vi.fn(),
}))

const storageMock = vi.hoisted(() => ({
  send: vi.fn(),
}))

vi.mock('../../shared/middleware/auth', () => ({
  authenticate: (
    req: { user?: { userId: string; role: string } },
    _res: unknown,
    next: () => void,
  ) => {
    req.user = { userId: 'user-1', role: 'BUILDER' }
    next()
  },
}))

vi.mock('../../shared/middleware/client-gate', () => ({
  clientGate: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}))

vi.mock('./files.access.service', () => ({
  canAccessFile: fileAccessMock.canAccessFile,
  canManageFile: vi.fn(),
  listFileChildren: vi.fn(),
  listProjectAttachmentsForPicker: vi.fn(),
}))

vi.mock('./files.list.service', () => ({
  getFile: vi.fn(),
  getFileForDownload: fileServiceMock.getFileForDownload,
  getFileWithShares: vi.fn(),
  listFiles: vi.fn(),
  projectFileExtraction: vi.fn(),
  softDeleteFile: vi.fn(),
}))

vi.mock('../../shared/lib/storage', () => ({
  R2_BUCKET: 'agencyos-test',
  s3: { send: storageMock.send },
}))

vi.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: vi.fn(),
}))

vi.mock('../gif-search/gif-search.service', () => ({
  isExternalAttachment: vi.fn().mockReturnValue(false),
}))

vi.mock('../sticker-search/sticker-search.service', () => ({
  isStickerAttachment: vi.fn().mockReturnValue(false),
}))

let server: http.Server
let base: string

beforeAll(async () => {
  const { fileRouter } = await import('./files.router')
  const app = express()
  app.use('/files', fileRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  fileServiceMock.getFileForDownload.mockResolvedValue({
    id: 'file-1',
    storageKey: 'chat-files/image.png',
    storageUrl: 'chat-files/image.png',
    fileName: 'image.png',
    fileSize: 3,
    mimeType: 'image/png',
  })
  fileAccessMock.canAccessFile.mockResolvedValue({ allowed: true })
  storageMock.send.mockResolvedValue({
    Body: {
      transformToByteArray: vi.fn().mockResolvedValue(Uint8Array.from([1, 2, 3])),
    },
  })
})

describe('GET /files/:id/content', () => {
  it('returns authorized image bytes from private storage', async () => {
    const response = await fetch(`${base}/files/file-1/content`)

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/png')
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(Uint8Array.from([1, 2, 3]))
    expect(fileAccessMock.canAccessFile).toHaveBeenCalledWith(
      'user-1',
      'file-1',
      'BUILDER',
      undefined,
    )
    expect(storageMock.send).toHaveBeenCalledOnce()
    expect(storageMock.send.mock.calls[0][0].input).toEqual({
      Bucket: 'agencyos-test',
      Key: 'chat-files/image.png',
    })
  })

  it('does not read storage when the user cannot access the file', async () => {
    fileAccessMock.canAccessFile.mockResolvedValue({ allowed: false })

    const response = await fetch(`${base}/files/file-1/content`)

    expect(response.status).toBe(404)
    expect(storageMock.send).not.toHaveBeenCalled()
  })

  it('returns authorized PDF bytes from private storage', async () => {
    fileServiceMock.getFileForDownload.mockResolvedValue({
      id: 'file-1',
      storageKey: 'chat-files/report.pdf',
      storageUrl: 'chat-files/report.pdf',
      fileName: 'report.pdf',
      fileSize: 3,
      mimeType: 'application/pdf',
    })

    const response = await fetch(`${base}/files/file-1/content`)

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('application/pdf')
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(Uint8Array.from([1, 2, 3]))
    expect(storageMock.send).toHaveBeenCalledOnce()
  })

  it('returns authorized DOCX bytes from private storage', async () => {
    fileServiceMock.getFileForDownload.mockResolvedValue({
      id: 'file-1',
      storageKey: 'chat-files/brief.docx',
      storageUrl: 'chat-files/brief.docx',
      fileName: 'brief.docx',
      fileSize: 3,
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    })

    const response = await fetch(`${base}/files/file-1/content`)

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    )
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(Uint8Array.from([1, 2, 3]))
    expect(storageMock.send).toHaveBeenCalledOnce()
  })

  it('returns authorized Markdown bytes from private storage', async () => {
    fileServiceMock.getFileForDownload.mockResolvedValue({
      id: 'file-1',
      storageKey: 'chat-files/guide.md',
      storageUrl: 'chat-files/guide.md',
      fileName: 'guide.md',
      fileSize: 3,
      mimeType: 'text/markdown',
    })

    const response = await fetch(`${base}/files/file-1/content`)

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('text/markdown')
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(Uint8Array.from([1, 2, 3]))
    expect(storageMock.send).toHaveBeenCalledOnce()
  })
})
