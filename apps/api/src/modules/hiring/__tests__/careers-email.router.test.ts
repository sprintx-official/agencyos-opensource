import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  integration: vi.fn(),
  list: vi.fn(),
  preview: vi.fn(),
  importCandidate: vi.fn(),
  dismiss: vi.fn(),
  bulkImport: vi.fn(),
}))

vi.mock('../careers-email-bulk.service', () => ({
  bulkImportCareersEmailCandidates: service.bulkImport,
}))

vi.mock('../careers-email.service', () => ({
  CareersEmailError: class CareersEmailError extends Error {
    constructor(
      readonly code: string,
      message: string,
      readonly candidateId?: string,
    ) {
      super(message)
    }
  },
  getCareersEmailIntegration: service.integration,
  listCareersEmailCandidates: service.list,
  getCareersEmailAttachment: service.preview,
  importCareersEmailCandidate: service.importCandidate,
  dismissCareersEmailCandidates: service.dismiss,
}))

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

let server: http.Server
let base: string
let generateAccessToken: typeof import('../../../shared/lib/tokens').generateAccessToken
let CareersEmailError: typeof import('../careers-email.service').CareersEmailError

beforeAll(async () => {
  ;({ generateAccessToken } = await import('../../../shared/lib/tokens'))
  ;({ CareersEmailError } = await import('../careers-email.service'))
  const { authenticate } = await import('../../../shared/middleware/auth')
  const { careersEmailRouter } = await import('../careers-email.router')
  const app = express()
  app.use(express.json())
  app.use('/careers-email', authenticate, careersEmailRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/careers-email`
})

afterAll(async () => {
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  service.integration.mockReturnValue({ configured: true, mailbox: 'careers@example.com' })
  service.list.mockResolvedValue([])
  service.dismiss.mockResolvedValue({ dismissedMessageIds: [] })
  service.bulkImport.mockResolvedValue({ results: [] })
})

function token(role: string): string {
  return generateAccessToken({ userId: '11111111-1111-1111-1111-111111111111', role })
}

function request(method: string, path: string, role?: string, body?: unknown) {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (role) headers.authorization = `Bearer ${token(role)}`
  return fetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

describe('careers email router', () => {
  it('requires authentication and an HR or OWNER role', async () => {
    expect((await request('GET', '/status')).status).toBe(401)
    for (const role of ['BUILDER', 'BD', 'CLIENT']) {
      expect((await request('GET', '/status', role)).status).toBe(403)
    }
    expect((await request('GET', '/status', 'HR')).status).toBe(200)
    expect((await request('GET', '/status', 'OWNER')).status).toBe(200)
  })

  it('returns integration status and unimported messages', async () => {
    service.list.mockResolvedValue([{ messageId: 'message-1' }])

    const status = await request('GET', '/status', 'HR')
    const messages = await request('GET', '/messages', 'OWNER')

    expect(await status.json()).toEqual({
      data: { configured: true, mailbox: 'careers@example.com' },
    })
    expect(await messages.json()).toEqual({ data: [{ messageId: 'message-1' }] })
  })

  it('streams a validated attachment with safe preview headers', async () => {
    service.preview.mockResolvedValue({
      bytes: Buffer.from('pdf-bytes'),
      fileName: 'Ada CV.pdf',
      mimeType: 'application/pdf',
      size: 9,
    })

    const response = await request('POST', '/preview', 'HR', {
      messageId: 'message-1',
      attachmentId: 'attachment-1',
    })

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('application/pdf')
    expect(response.headers.get('content-disposition')).toBe(
      "inline; filename*=UTF-8''Ada%20CV.pdf",
    )
    expect(Buffer.from(await response.arrayBuffer()).toString()).toBe('pdf-bytes')
  })

  it('validates preview and import bodies before calling the service', async () => {
    const preview = await request('POST', '/preview', 'HR', {
      messageId: '',
      attachmentId: 'attachment-1',
    })
    const imported = await request('POST', '/import', 'HR', {
      messageId: 'message-1',
      attachmentId: 'attachment-1',
      name: '',
    })

    expect(preview.status).toBe(400)
    expect(imported.status).toBe(400)
    expect(service.preview).not.toHaveBeenCalled()
    expect(service.importCandidate).not.toHaveBeenCalled()
  })

  it('creates a candidate with the authenticated importer', async () => {
    service.importCandidate.mockResolvedValue({ id: 'candidate-1' })

    const response = await request('POST', '/import', 'HR', {
      messageId: 'message-1',
      attachmentId: 'attachment-1',
      name: 'Ada Applicant',
    })

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ data: { id: 'candidate-1' } })
    expect(service.importCandidate).toHaveBeenCalledWith('11111111-1111-1111-1111-111111111111', {
      messageId: 'message-1',
      attachmentId: 'attachment-1',
      name: 'Ada Applicant',
    })
  })

  it('validates bulk dismissal before calling the service', async () => {
    const empty = await request('POST', '/dismiss/bulk', 'HR', { messageIds: [] })
    const repeated = await request('POST', '/dismiss/bulk', 'OWNER', {
      messageIds: ['message-1', 'message-1'],
    })

    expect(empty.status).toBe(400)
    expect(repeated.status).toBe(400)
    expect(service.dismiss).not.toHaveBeenCalled()
  })

  it('dismisses selected emails for the authenticated manager', async () => {
    service.dismiss.mockResolvedValue({ dismissedMessageIds: ['message-1', 'message-2'] })

    const response = await request('POST', '/dismiss/bulk', 'HR', {
      messageIds: ['message-1'],
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      data: { dismissedMessageIds: ['message-1', 'message-2'] },
    })
    expect(service.dismiss).toHaveBeenCalledWith('11111111-1111-1111-1111-111111111111', [
      'message-1',
    ])
  })

  it('validates bulk imports before starting external work', async () => {
    const empty = await request('POST', '/import/bulk', 'HR', { items: [] })
    const repeatedItem = {
      messageId: 'message-1',
      attachmentId: 'attachment-1',
      name: 'Ada Applicant',
    }
    const repeated = await request('POST', '/import/bulk', 'OWNER', {
      items: [repeatedItem, repeatedItem],
    })

    expect(empty.status).toBe(400)
    expect(repeated.status).toBe(400)
    expect(service.bulkImport).not.toHaveBeenCalled()
  })

  it('returns ordered bulk import outcomes for the authenticated manager', async () => {
    const items = [{ messageId: 'message-1', attachmentId: 'attachment-1', name: 'Ada Applicant' }]
    service.bulkImport.mockResolvedValue({
      results: [{ messageId: 'message-1', status: 'CREATED', candidateId: 'candidate-1' }],
    })

    const response = await request('POST', '/import/bulk', 'HR', { items })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      data: {
        results: [{ messageId: 'message-1', status: 'CREATED', candidateId: 'candidate-1' }],
      },
    })
    expect(service.bulkImport).toHaveBeenCalledWith('11111111-1111-1111-1111-111111111111', items)
  })

  it.each([
    ['NOT_CONFIGURED', 503],
    ['GRAPH_UNAVAILABLE', 502],
    ['NOT_FOUND', 404],
    ['INVALID_ATTACHMENT', 422],
  ] as const)('maps %s service errors to %i', async (code, expectedStatus) => {
    service.list.mockRejectedValue(new CareersEmailError(code, 'Safe service error'))

    const response = await request('GET', '/messages', 'HR')

    expect(response.status).toBe(expectedStatus)
    expect(await response.json()).toEqual({
      error: { code, message: 'Safe service error' },
    })
  })

  it('returns the existing candidate on duplicate import', async () => {
    service.importCandidate.mockRejectedValue(
      new CareersEmailError('CONFLICT', 'This email was already imported', 'candidate-existing'),
    )

    const response = await request('POST', '/import', 'HR', {
      messageId: 'message-1',
      attachmentId: 'attachment-1',
      name: 'Ada Applicant',
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({
      error: {
        code: 'CONFLICT',
        message: 'This email was already imported',
        candidateId: 'candidate-existing',
      },
    })
  })
})
