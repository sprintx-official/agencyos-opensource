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

vi.mock('./meetings-recording-upload.service', () => ({
  MeetingRecordingUploadError: class MeetingRecordingUploadError extends Error {
    constructor(
      public code: string,
      message: string,
    ) {
      super(message)
      this.name = 'MeetingRecordingUploadError'
    }
  },
  initiateMeetingRecordingUpload: serviceMock.initiate,
  signMeetingRecordingPart: serviceMock.signPart,
  completeMeetingRecordingUpload: serviceMock.complete,
  abortMeetingRecordingUpload: serviceMock.abort,
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: {
    error: vi.fn(),
  },
}))

let server: http.Server
let baseUrl: string
let role = 'OWNER'

beforeAll(async () => {
  const { meetingsRecordingUploadRouter } = await import('./meetings-recording-upload.router')
  const app = express()
  app.use(express.json())
  app.use((req: AuthRequest, _res, next) => {
    req.user = { userId: 'user-1', role }
    next()
  })
  app.use('/meetings/:id/recording', meetingsRecordingUploadRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const port = (server.address() as AddressInfo).port
  baseUrl = `http://127.0.0.1:${port}/meetings/meeting-1/recording`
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

describe('meeting recording multipart upload router', () => {
  it('initiates an upload for an editable recording', async () => {
    serviceMock.initiate.mockResolvedValue({
      uploadId: 'upload-1',
      storageKey: 'recordings/meeting-1/recording.mp4',
      partSize: 64 * 1024 * 1024,
    })

    const response = await request('/uploads', {
      fileName: 'meeting.mp4',
      mimeType: 'video/mp4',
      fileSize: 1024,
    })

    expect(response.status).toBe(201)
    expect(serviceMock.initiate).toHaveBeenCalledWith(
      'meeting-1',
      { fileName: 'meeting.mp4', mimeType: 'video/mp4', fileSize: 1024 },
      { userId: 'user-1', role: 'OWNER' },
    )
  })

  it('rejects invalid initiation data before calling the service', async () => {
    const response = await request('/uploads', {
      fileName: 'meeting.pdf',
      mimeType: 'application/pdf',
      fileSize: 1024,
    })

    expect(response.status).toBe(400)
    expect(serviceMock.initiate).not.toHaveBeenCalled()
  })

  it('returns a signed part URL', async () => {
    serviceMock.signPart.mockResolvedValue({ url: 'https://r2.test/part' })

    const response = await request('/uploads/part-url', {
      uploadId: 'upload-1',
      storageKey: 'recordings/meeting-1/recording.mp4',
      partNumber: 2,
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ data: { url: 'https://r2.test/part' } })
    expect(serviceMock.signPart).toHaveBeenCalledWith(
      {
        meetingId: 'meeting-1',
        uploadId: 'upload-1',
        storageKey: 'recordings/meeting-1/recording.mp4',
        partNumber: 2,
      },
      { userId: 'user-1', role: 'OWNER' },
    )
  })

  it('completes an upload and returns updated recording metadata', async () => {
    serviceMock.complete.mockResolvedValue({
      id: 'meeting-1',
      recordingStorageKey: 'recordings/meeting-1/recording.mp4',
    })

    const response = await request('/uploads/complete', {
      uploadId: 'upload-1',
      storageKey: 'recordings/meeting-1/recording.mp4',
      fileName: 'meeting.mp4',
      mimeType: 'video/mp4',
      fileSize: 1024,
      parts: [{ partNumber: 1, etag: '"etag-1"' }],
    })

    expect(response.status).toBe(200)
    expect(serviceMock.complete).toHaveBeenCalledWith(
      expect.objectContaining({ meetingId: 'meeting-1' }),
      { userId: 'user-1', role: 'OWNER' },
    )
  })

  it('aborts an upload without returning a response body', async () => {
    serviceMock.abort.mockResolvedValue(undefined)

    const response = await request('/uploads/abort', {
      uploadId: 'upload-1',
      storageKey: 'recordings/meeting-1/recording.mp4',
    })

    expect(response.status).toBe(204)
    expect(await response.text()).toBe('')
  })

  it('maps upload errors and enforces meeting upload roles', async () => {
    const { MeetingRecordingUploadError } = await import('./meetings-recording-upload.service')
    serviceMock.initiate.mockRejectedValue(
      new MeetingRecordingUploadError('NOT_FOUND', 'Meeting not found'),
    )

    expect(
      (
        await request('/uploads', {
          fileName: 'meeting.mp4',
          mimeType: 'video/mp4',
          fileSize: 1024,
        })
      ).status,
    ).toBe(404)

    role = 'BUILDER'
    expect(
      (
        await request('/uploads', {
          fileName: 'meeting.mp4',
          mimeType: 'video/mp4',
          fileSize: 1024,
        })
      ).status,
    ).toBe(403)
  })
})
